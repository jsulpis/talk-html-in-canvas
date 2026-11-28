<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useSlideContext } from "@slidev/client";
import { showOverview } from "@slidev/client/state/storage.ts";
import {
  glCanvas,
  onPointerEvents,
  onResize,
  updateElementRect,
} from "@radiancejs/gl";

import GlassCard from "./GlassCard.vue";

const canvas = ref<HTMLCanvasElement | null>(null);
const source = ref<HTMLElement | null>(null);

const { $nav, $page } = useSlideContext();
const nearby = computed(
  () => Math.abs($nav.value.currentSlideNo - $page.value) <= 1,
);
const active = computed(() => nearby.value && !showOverview.value);

// CSS pixels. The card is centered in the canvas and the bubble roams over it.
const CARD_W = 1040;
const CARD_H = 480;
const RADIUS = 150;
const FOLLOW = 260; // ms for the bubble to catch up with its target
const EYE_DEPTH = 0.25; // distance from the sphere center to the card, in radii
const IOR = 1.3;
const DISPERSION = 0.025;

const vertex = /* glsl */ `
  in vec2 aPosition;

  void main() {
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uDpr;
  uniform vec3 uBubble; // center x, center y (up), radius, in CSS pixels
  uniform vec4 uCard;   // x, y (bottom), width, height, in CSS pixels

  out vec4 outColor;

  const vec3 BG = vec3(0.965, 0.976, 0.992);
  const vec3 SHADOW = vec3(0.06, 0.14, 0.34);
  const vec3 KEY = normalize(vec3(-0.45, 0.65, 0.6));

  vec4 cardAt(vec2 p) {
    vec2 uv = (p - uCard.xy) / uCard.zw;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
    vec4 t = textureLod(uTexture, uv, 0.0);
    return vec4(t.rgb * t.a, t.a);
  }

  vec3 sceneAt(vec2 p) {
    vec4 c = cardAt(p);
    return c.rgb + (1.0 - c.a) * BG;
  }

  // Ray straight into the sphere, bent by the surface, then on to the card.
  vec3 through(vec2 d, float z, float eta) {
    vec3 N = vec3(d / uBubble.z, z);
    vec3 T = refract(vec3(0.0, 0.0, -1.0), N, eta);
    float dist = (z + ${EYE_DEPTH.toFixed(3)}) * uBubble.z;
    return sceneAt(uBubble.xy + d + T.xy / -T.z * dist);
  }

  vec3 environment(vec3 r) {
    vec3 c = mix(vec3(0.5, 0.62, 0.84), vec3(0.96, 0.98, 1.0), r.y * 0.5 + 0.5);
    // A softbox up on the left.
    vec2 q = (r.xy - vec2(-0.42, 0.58)) * vec2(1.0, 1.5);
    return c + vec3(1.2) * smoothstep(0.3, 0.12, length(q));
  }

  void main() {
    vec2 p = gl_FragCoord.xy / uDpr;
    vec2 d = p - uBubble.xy;
    float len = length(d);

    // Soft shadow on the card, offset away from the light, with a lighter core
    // where the glass focuses it.
    vec2 q = (p - uBubble.xy - vec2(0.3, -1.25) * uBubble.z) / (uBubble.z * vec2(0.95, 0.3));
    float q2 = dot(q, q);
    float sh = exp(-q2 * 1.4) * 0.26 * (1.0 - 0.6 * exp(-q2 * 5.0));

    vec4 base = cardAt(p);
    vec4 color = vec4(SHADOW * sh, sh) + (1.0 - sh) * base;

    float mask = 1.0 - smoothstep(uBubble.z - 1.5, uBubble.z, len);
    if (mask > 0.0) {
      float z = sqrt(max(1.0 - pow(len / uBubble.z, 2.0), 0.0));
      vec3 N = vec3(d / uBubble.z, z);
      vec3 V = vec3(0.0, 0.0, 1.0);

      vec3 glass = vec3(
        through(d, z, 1.0 / (${IOR.toFixed(3)} - ${DISPERSION.toFixed(3)})).r,
        through(d, z, 1.0 / ${IOR.toFixed(3)}).g,
        through(d, z, 1.0 / (${IOR.toFixed(3)} + ${DISPERSION.toFixed(3)})).b
      );
      glass *= vec3(0.95, 0.98, 1.0);

      float fresnel = 0.04 + 0.96 * pow(1.0 - z, 4.0);
      vec3 reflection = environment(reflect(-V, N));
      float spec = pow(max(dot(N, normalize(KEY + V)), 0.0), 240.0) * 2.5
        + pow(max(dot(N, normalize(vec3(0.5, -0.7, 0.5) + V)), 0.0), 120.0) * 0.3;

      vec3 rgb = mix(glass, reflection, fresnel) + spec;
      // Thin darker band at the very rim, like the edge of a real bubble.
      rgb *= 1.0 - 0.18 * smoothstep(0.88, 1.0, len / uBubble.z);
      color = mix(color, vec4(rgb, 1.0), mask);
    }

    outColor = color;
  }
`;

let renderer: ReturnType<typeof glCanvas>;
let pointerEvents: ReturnType<typeof onPointerEvents> | null = null;
let sizeWatcher: ReturnType<typeof onResize> | null = null;

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const target = { x: 0, y: 0, hovering: false };
const bubble = { x: 0, y: 0, time: 0, ready: false };

// The bubble drifts on its own, and chases the pointer while it is over the canvas.
function stepBubble(time: number, width: number, height: number) {
  if (reducedMotion.matches) return { x: width * 0.62, y: height / 2 };

  const idle = {
    x: width / 2 + Math.sin(time * 0.00045) * width * 0.27,
    y: height / 2 + Math.sin(time * 0.0007 + 1) * height * 0.14,
  };
  const goal = target.hovering ? target : idle;
  const dt = bubble.ready ? Math.min(time - bubble.time, 100) : Infinity;
  const k = 1 - Math.exp(-dt / FOLLOW);
  bubble.x = bubble.ready ? bubble.x + (goal.x - bubble.x) * k : goal.x;
  bubble.y = bubble.ready ? bubble.y + (goal.y - bubble.y) * k : goal.y;
  bubble.time = time;
  bubble.ready = true;
  return {
    x: bubble.x,
    y: bubble.y + Math.sin(time * 0.002) * 8,
  };
}

function cardOrigin(el: HTMLCanvasElement) {
  return {
    x: (el.clientWidth - CARD_W) / 2,
    y: (el.clientHeight - CARD_H) / 2,
  };
}

function init() {
  const el = canvas.value;
  const card = source.value;
  // Slidev mounts the slide while it is still hidden, so wait for a real size.
  if (!el || !card || renderer || !el.clientWidth || !el.clientHeight) return;

  renderer = glCanvas({
    canvas: el,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    renderMode: "continuous",
    immediate: false,
    vertex,
    fragment,
    uniforms: {
      // Live texture captured from the HTML card.
      uTexture: { src: card, generateMipmaps: false },
      uDpr: () => renderer.dpr,
      uBubble: ({ time }) => {
        const { x, y } = stepBubble(time, el.clientWidth, el.clientHeight);
        return [x, el.clientHeight - y, RADIUS];
      },
      uCard: () => {
        const { x, y } = cardOrigin(el);
        return [x, y, CARD_W, CARD_H];
      },
    },
    attributes: {
      aPosition: { size: 2, data: [-1, -1, 1, -1, 1, 1, -1, 1] },
      index: { size: 1, data: [0, 1, 2, 0, 2, 3] },
    },
    blending: "normal",
    depthTest: false,
    webglAttributes: { alpha: true, antialias: true, premultipliedAlpha: true },
  });

  // The DOM card sits where it is drawn, so its text stays selectable.
  renderer.onAfterRender(() => {
    updateElementRect(card, {
      ...cardOrigin(el),
      width: CARD_W,
      height: CARD_H,
    });
  });
  renderer.onCanvasReady(() => renderer.render());

  if (active.value) renderer.play();
}

onMounted(() => {
  const el = canvas.value;
  if (!el) return;

  pointerEvents = onPointerEvents(el, {
    enter: () => (target.hovering = true),
    move: ({ pointer, boundingRect }) => {
      // The slide is scaled by a CSS transform: convert back to CSS pixels.
      target.x =
        ((pointer.x - boundingRect.left) / boundingRect.width) * el.clientWidth;
      target.y =
        ((pointer.y - boundingRect.top) / boundingRect.height) *
        el.clientHeight;
    },
    leave: () => (target.hovering = false),
  });

  // Slidev mounts the slide while hidden: wait for a real size, then glCanvas
  // takes over resizing.
  sizeWatcher = onResize(el, () => {
    init();
    if (renderer) sizeWatcher?.stop();
  });
  watch(active, (on) => (on ? renderer?.play() : renderer?.pause()), {
    immediate: true,
  });
  init();
  // The card is only painted once its fonts are there.
  document.fonts.ready.then(() => el.requestPaint?.());
});

onBeforeUnmount(() => {
  pointerEvents?.stop();
  sizeWatcher?.stop();
  renderer?.dispose();
});
</script>

<template>
  <canvas ref="canvas" content="drawable" class="glass-bubble">
    <!-- The card must stay in the drawable subtree to become the texture. -->
    <div ref="source" drawable>
      <GlassCard />
    </div>
  </canvas>
</template>

<style scoped>
.glass-bubble {
  display: block;
  width: 100%;
  height: 100%;
  user-select: text;
  touch-action: none;
}
</style>
