<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useSlideContext } from "@slidev/client";
import { showOverview } from "@slidev/client/state/storage.ts";
import { glCanvas, pingPongFBO, updateElementRect } from "@radiancejs/gl";

import SquaresCard from "./SquaresCard.vue";

const canvas = ref<HTMLCanvasElement | null>(null);
const source = ref<HTMLElement | null>(null);
const visible = ref(false);

const { $nav, $page } = useSlideContext();
const nearby = computed(
  () => Math.abs($nav.value.currentSlideNo - $page.value) <= 1,
);
const active = computed(() => nearby.value && !showOverview.value);

// World units: the canvas is VIEW_H tall and centered on the origin. Every
// cell of the ROWS x COLS grid is a square that shows the pixel of the HTML
// card behind it, and hides itself where the card is transparent.
const CARD_W = 800; // the card and the canvas share this size, in CSS pixels
const CARD_H = 640;
const ASPECT = CARD_W / CARD_H;
const VIEW_H = 9;
const ROWS = 160;
const COLS = Math.round(ROWS * ASPECT);
const COUNT = COLS * ROWS;
const CELL = VIEW_H / ROWS;
const SQUARE = CELL * 0.92;
const FONT = '900 230px Inter';

// Same feel as the balls / cubes slides: elastic return + pointer repulsion.
const SPRING = 0.02;
const DAMPING = 0.82;
const REPEL_RADIUS = 1.8;
const REPEL_FORCE = 0.25;
const SPEED = 0.6;

type Vec2 = [number, number];

let renderer: ReturnType<typeof glCanvas>;
let sim: ReturnType<typeof pingPongFBO> | null = null;
let observer: ResizeObserver | null = null;
let raf = 0;
let running = false;
let lastFrame = 0;
const pointer = { x: 999, y: 999, inside: false };
const prevPointer = { x: 999, y: 999 };

const HASH = /* glsl */ `
  float hash(float n) {
    return fract(sin(n * 127.1) * 43758.5453);
  }
`;

const vertex = /* glsl */ `
  in vec2 aCorner;
  in float aId;

  uniform sampler2D uState;
  uniform sampler2D uText;
  uniform vec2 uView;
  uniform vec2 uGrid;

  flat out vec4 vColor;

  ${HASH}

  void main() {
    int id = int(aId + 0.5);
    int cols = int(uGrid.x);
    vec2 home = vec2(
      float(id % cols) + 0.5 - uGrid.x * 0.5,
      uGrid.y * 0.5 - float(id / cols) - 0.5
    ) * ${CELL};

    // The HTML card covers the whole canvas: sample it at this cell's home.
    // The squares are where the card is opaque (its text). The text selection
    // is painted red and translucent (see the style below): it gets faint squares.
    vec4 html = textureLod(uText, home / (uGrid * ${CELL}) + 0.5, 0.0);
    bool red = html.r > 0.5 * html.a;
    bool text = html.a >= 0.5 && !red;
    bool selection = !text && red && html.a > 0.2;
    if (!text && !selection) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vColor = vec4(0.0);
      return;
    }

    int width = textureSize(uState, 0).x;
    vec2 pos = texelFetch(uState, ivec2(id % width, id / width), 0).xy;

    // Spin with the distance from home, and unwind to flat as it returns.
    float angle = min(length(pos - home), 2.5) * 1.4 * (hash(float(id)) > 0.5 ? 1.0 : -1.0);
    float c = cos(angle);
    float s = sin(angle);
    vec2 p = pos + mat2(c, s, -s, c) * aCorner * ${SQUARE} * 0.5;

    // Light blue to deep blue from left to right.
    vec3 blue = mix(vec3(0.376, 0.725, 0.98), vec3(0.039, 0.31, 0.749), home.x / (uGrid.x * ${CELL}) + 0.5);
    vColor = vec4(blue * (0.94 + 0.12 * hash(float(id) + 7.0)), selection ? 0.35 : 1.0);
    gl_Position = vec4(p / uView, 0.0, 1.0);
  }
`;

const fragment = /* glsl */ `
  flat in vec4 vColor;
  out vec4 outColor;

  void main() {
    outColor = vec4(vColor.rgb * vColor.a, vColor.a);
  }
`;

// One texel per cell: xy = position, zw = velocity.
const simFragment = /* glsl */ `
  uniform sampler2D tState;
  uniform vec2 uGrid;
  uniform vec2 uPointer;
  uniform float uPointerOn;
  uniform float uSpeed;
  uniform float uDt;
  uniform float uDamping;
  uniform float uReset;

  out vec4 outColor;

  ${HASH}

  void main() {
    ivec2 coord = ivec2(gl_FragCoord.xy);
    int width = textureSize(tState, 0).x;
    int id = coord.y * width + coord.x;
    int cols = int(uGrid.x);
    // The texture is padded to a square; pad texels are never read.
    if (id >= cols * int(uGrid.y)) {
      outColor = vec4(0.0);
      return;
    }

    vec2 home = vec2(
      float(id % cols) + 0.5 - uGrid.x * 0.5,
      uGrid.y * 0.5 - float(id / cols) - 0.5
    ) * ${CELL};

    if (uReset > 0.5) {
      outColor = vec4(home, 0.0, 0.0);
      return;
    }

    vec4 state = texelFetch(tState, coord, 0);
    vec2 pos = state.xy;
    vec2 vel = state.zw;

    if (uPointerOn > 0.5 && uSpeed > 0.01) {
      vec2 d = pos - uPointer;
      float dist = length(d);
      if (dist < ${REPEL_RADIUS.toFixed(3)} && dist > 0.0001) {
        float ratio = dist / ${REPEL_RADIUS.toFixed(3)};
        float falloff = 1.0 - ratio * ratio * (3.0 - 2.0 * ratio);
        float push = falloff * ${REPEL_FORCE.toFixed(3)} * (1.0 + uSpeed * 2.0) * uDt;
        // Mostly radial, plus this square's own random direction.
        float a = hash(float(id) + 11.7) * 6.2831853;
        vel += (d / dist + vec2(cos(a), sin(a))) * push;
      }
    }

    // Elastic pull back to the square's place in the title.
    vel += (home - pos) * ${SPRING.toFixed(3)} * uDt;
    vel *= uDamping;
    pos += vel * uDt;

    // Snap back to the exact grid so the resting title stays crisp.
    if (length(pos - home) < 0.0007 && length(vel) < 0.0005) {
      pos = home;
      vel = vec2(0.0);
    }

    outColor = vec4(pos, vel);
  }
`;

const corners = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]);
const cornerIndices = new Uint16Array([0, 1, 2, 0, 2, 3]);
const ids = new Float32Array(COUNT).map((_, i) => i);

function makeInitialState() {
  const data = new Float32Array(COUNT * 4);
  for (let id = 0; id < COUNT; id++) {
    data[id * 4] = ((id % COLS) + 0.5 - COLS / 2) * CELL;
    data[id * 4 + 1] = (ROWS / 2 - Math.floor(id / COLS) - 0.5) * CELL;
  }
  return data;
}

function stepSim(scale: number) {
  if (!sim) return;
  let speed = pointer.inside
    ? Math.hypot(pointer.x - prevPointer.x, pointer.y - prevPointer.y) / scale
    : 0;
  if (speed > 3) speed = 3;
  prevPointer.x = pointer.x;
  prevPointer.y = pointer.y;

  const dt = scale * SPEED;
  sim.uniforms.uPointer = [pointer.x, pointer.y];
  sim.uniforms.uPointerOn = pointer.inside ? 1 : 0;
  sim.uniforms.uSpeed = speed;
  sim.uniforms.uDt = dt;
  sim.uniforms.uDamping = Math.pow(DAMPING, dt);
  sim.render();
}

// Write the resting title into both buffers (ping-pong swaps them).
function resetSim() {
  if (!sim) return;
  sim.uniforms.uReset = 1;
  sim.render();
  sim.render();
  sim.uniforms.uReset = 0;
}

function frame(now: number) {
  raf = requestAnimationFrame(frame);
  const scale = lastFrame ? Math.min((now - lastFrame) / (1000 / 60), 3) : 1;
  lastFrame = now;
  if (!renderer || !canvas.value?.clientWidth) return;
  stepSim(scale);
  renderer.render();
}

function resize() {
  const el = canvas.value;
  if (!el || !el.clientWidth || !el.clientHeight) return;
  renderer.setSize({
    width: Math.round(el.clientWidth * renderer.dpr),
    height: Math.round(el.clientHeight * renderer.dpr),
  });
}

function start() {
  if (running) return;
  running = true;
  lastFrame = 0;
  raf = requestAnimationFrame(frame);
}

function stop() {
  running = false;
  cancelAnimationFrame(raf);
  // Leave the overview preview and the next visit with the intact title.
  resetSim();
  renderer?.render();
}

// Pointer in world units, matching the canvas' orthographic view.
function updatePointer(event: PointerEvent, resetPrev = false) {
  const rect = canvas.value!.getBoundingClientRect();
  const viewW = VIEW_H * (rect.width / rect.height);
  pointer.x = (((event.clientX - rect.left) / rect.width) * 2 - 1) * (viewW / 2);
  pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1) * (VIEW_H / 2);
  pointer.inside = true;
  if (resetPrev) {
    prevPointer.x = pointer.x;
    prevPointer.y = pointer.y;
  }
}

function onPointerLeave() {
  pointer.x = prevPointer.x = 999;
  pointer.y = prevPointer.y = 999;
  pointer.inside = false;
}

function init() {
  const el = canvas.value;
  const text = source.value;
  // Slidev mounts the slide while it is still hidden, so the WebGL pipeline
  // must wait for a real size instead of initializing at 0x0.
  if (!el || !text || renderer || !el.clientWidth || !el.clientHeight) return;

  renderer = glCanvas({
    canvas: el,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    renderMode: "manual",
    vertex,
    fragment,
    attributes: {
      aCorner: { size: 2, data: corners },
      aId: { size: 1, data: ids, divisor: 1 },
      index: { size: 1, data: cornerIndices },
    },
    uniforms: {
      // Live texture captured from the HTML card.
      uText: { src: text, generateMipmaps: false },
      uState: () => sim!.texture,
      uGrid: [COLS, ROWS] as Vec2,
      uView: ({ canvasResolution }) =>
        [
          (VIEW_H * canvasResolution[0]) / canvasResolution[1] / 2,
          VIEW_H / 2,
        ] as Vec2,
    },
    drawMode: "TRIANGLES",
    webglAttributes: { alpha: true, antialias: true, premultipliedAlpha: true },
  });

  renderer.gl.clearColor(0, 0, 0, 0);
  renderer.onAfterRender(() => {
    // The DOM card sits where it is drawn, so its text can be selected.
    updateElementRect(text, { x: 0, y: 0, width: CARD_W, height: CARD_H });
  });
  resize();

  sim = pingPongFBO({
    gl: renderer.gl,
    fragment: simFragment,
    dataTexture: { name: "tState", initialData: makeInitialState() },
    uniforms: {
      uGrid: [COLS, ROWS] as Vec2,
      uPointer: [0, 0] as Vec2,
      uPointerOn: 0,
      uSpeed: 0,
      uDt: 0,
      uDamping: 1,
      uReset: 0,
    },
  });
  resetSim();

  if (active.value) {
    start();
  } else {
    renderer.render();
  }
}

onMounted(() => {
  const el = canvas.value;
  if (!el) return;

  observer = new ResizeObserver(() => (renderer ? resize() : init()));
  observer.observe(el);
  watch(active, (on) => (on ? start() : stop()), { immediate: true });
  init();

  // The title is only painted once its font is there.
  document.fonts.load(FONT).then(() => {
    el.requestPaint?.();
    requestAnimationFrame(() => requestAnimationFrame(() => (visible.value = true)));
  });
});

onBeforeUnmount(() => {
  stop();
  observer?.disconnect();
  sim?.dispose();
  renderer?.dispose();
});
</script>

<template>
  <div class="decomposition">
    <figure>
      <div class="panel panel--card">
        <div class="card-scale"><SquaresCard /></div>
      </div>
      <figcaption>Position</figcaption>
    </figure>
    <span class="arrow" aria-hidden="true"><lucide-arrow-big-right /></span>
    <figure>
      <div class="panel panel--squares">
        <canvas
          ref="canvas"
          content="drawable"
          :class="{ 'is-visible': visible }"
          @pointerenter="updatePointer($event, true)"
          @pointermove="updatePointer"
          @pointerleave="onPointerLeave"
        >
          <!-- The card must stay in the drawable subtree to become the texture. -->
          <div ref="source" drawable>
            <SquaresCard />
          </div>
        </canvas>
      </div>
    </figure>
  </div>
</template>

<style scoped>
.decomposition {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 48px;
  margin-left: 70px;
}

.arrow {
  display: flex;
  align-items: center;
  color: var(--text-faint);
  font-size: 6rem;
  line-height: 1;
  user-select: none;
}

figure {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  margin: 0;
}

.panel--card {
  box-shadow: 0 0 0 3px var(--grid);
  width: 450px;
  height: v-bind("`${(450 * CARD_H) / CARD_W}px`");
  overflow: hidden;
}

/* The card is designed at CARD_W x CARD_H, shown at 450px wide. */
.card-scale {
  width: v-bind("`${CARD_W}px`");
  height: v-bind("`${CARD_H}px`");
  transform: scale(v-bind("450 / CARD_W"));
  transform-origin: top left;
}

.panel--squares {
  width: v-bind("`${CARD_W}px`");
  height: v-bind("`${CARD_H}px`");
}

canvas {
  display: block;
  user-select: text;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 500ms 200ms var(--motion-ease);
  touch-action: none;
}

canvas.is-visible {
  opacity: 1;
}

/* The selection is drawn into the texture: translucent red = faint squares. */
.panel--squares :deep(.squares-card)::selection {
  background: rgb(255 0 0 / 0.35);
  color: #000;
}

figcaption {
  color: var(--text-body);
  font-size: 3rem;
  margin-top: 1rem;
  line-height: 1;
}
</style>
