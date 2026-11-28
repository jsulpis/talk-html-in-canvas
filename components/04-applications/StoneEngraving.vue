<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { resolveAssetUrl, useSlideContext } from "@slidev/client";
import { showOverview } from "@slidev/client/state/storage.ts";
import { glCanvas, loadTexture, updateElementMatrix } from "@radiancejs/gl";
import { mat4 } from "gl-matrix";

import EngraveCard from "./EngraveCard.vue";

const props = defineProps<{ name: string }>();

const canvas = ref<HTMLCanvasElement | null>(null);
const source = ref<HTMLElement | null>(null);
let renderer: ReturnType<typeof glCanvas> | null = null;

const { $nav, $page } = useSlideContext();
const active = computed(
  () => $nav.value.currentSlideNo === $page.value && !showOverview.value,
);
watch(active, (on) => (on ? renderer?.play() : renderer?.pause()));

const FOV = (24 * Math.PI) / 180;
const CARD_W = 800; // the card and the canvas share this size, in CSS pixels
const CARD_H = 640;
const HALF = 1; // half width of the slab, in world units
const HALF_H = (HALF * CARD_H) / CARD_W; // half height
// Straight above the slab, and just far enough for it to fill the canvas.
const EYE = [0, HALF_H / Math.tan(FOV / 2), 0] as const;
const UV_SCALE = 0.5; // gravel tiles per world unit
const DEPTH = 0.07; // engraving depth
const NORMAL_STRENGTH = 1.0;
const LIGHT_ELEVATION = 0.7; // y component of the light direction: low = raking light
const SPEED = 0.0007;
const EDGE = (2 * HALF * 4) / CARD_W; // bevel width: 4 card pixels

// GLSL has no implicit int -> float: always print constants with a decimal point.
const glf = (n: number) => n.toFixed(6);

const vertex = /* glsl */ `
  in vec2 aPos;

  uniform mat4 uViewProj;

  out vec3 vWorld;

  void main() {
    // Slab lying in the XZ plane, normal pointing up (+Y).
    vWorld = vec3(aPos.x, 0.0, aPos.y);
    gl_Position = uViewProj * vec4(vWorld, 1.0);
  }
`;

const fragment = /* glsl */ `
  in vec3 vWorld;

  uniform sampler2D uDiffuse;
  uniform sampler2D uNormal;
  uniform sampler2D uRough;
  uniform sampler2D uAo;
  uniform sampler2D uCard;
  uniform vec3 uLightDir;

  out vec4 outColor;

  const vec3 EYE = vec3(${glf(EYE[0])}, ${glf(EYE[1])}, ${glf(EYE[2])});
  const vec3 LIGHT_COLOR = vec3(1.0, 0.96, 0.9) * 4.6;
  const vec3 SKY_COLOR = vec3(0.6, 0.68, 0.8) * 0.55;
  const float PI = 3.14159265;

  // The HTML card is only a texture: its darkness is the engraving depth (black
  // text on white). Its top edge is the far edge of the slab.
  float carve(vec2 xz) {
    vec2 c = vec2(xz.x / ${glf(2 * HALF)} + 0.5, 0.5 - xz.y / ${glf(2 * HALF_H)});
    return 1.0 - dot(texture(uCard, c).rgb, vec3(0.2126, 0.7152, 0.0722));
  }

  // Height of the engraved surface (0 = top of the stone).
  float surface(vec2 xz) {
    return -${glf(DEPTH)} * carve(xz);
  }

  float distribution(float NdotH, float a) {
    float a2 = a * a;
    float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
    return a2 / (PI * d * d);
  }

  float geometry(float NdotV, float NdotL, float a) {
    float k = (a + 1.0) * (a + 1.0) / 8.0;
    float gv = NdotV / (NdotV * (1.0 - k) + k);
    float gl = NdotL / (NdotL * (1.0 - k) + k);
    return gv * gl;
  }

  void main() {
    vec2 xz = vWorld.xz;
    vec2 uv = vec2(xz.x, -xz.y) * ${glf(UV_SCALE)};

    float cut = carve(xz);
    // Freshly cut stone is a bit darker than the weathered surface.
    vec3 stone = pow(texture(uDiffuse, uv).rgb, vec3(2.2));
    // The gravel texture is brownish: pull it toward a neutral concrete grey.
    stone = mix(stone, vec3(dot(stone, vec3(0.2126, 0.7152, 0.0722))), 0.6);
    vec3 albedo = stone * (1.0 - 0.2 * cut);
    float roughness = clamp(texture(uRough, uv).r, 0.08, 1.0);
    float ao = texture(uAo, uv).r * (1.0 - 0.3 * cut);

    // Stone grain (OpenGL normal map: tangent = +X, bitangent = -Z, normal = +Y), as slopes.
    vec3 t = texture(uNormal, uv).xyz * 2.0 - 1.0;
    vec3 grain = vec3(t.x * ${glf(NORMAL_STRENGTH)}, t.z, -t.y * ${glf(NORMAL_STRENGTH)});
    vec2 slope = -grain.xz / grain.y;

    // Engraving slope: gradient of the carved surface (finite differences).
    float e = ${glf(EDGE)};
    slope += vec2(
      surface(xz + vec2(e, 0.0)) - surface(xz - vec2(e, 0.0)),
      surface(xz + vec2(0.0, e)) - surface(xz - vec2(0.0, e))
    ) / (2.0 * e);
    vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));

    vec3 L = normalize(uLightDir);
    vec3 V = normalize(EYE - vWorld);
    vec3 H = normalize(L + V);

    // Self-shadowing: march the engraved surface toward the light, so the walls
    // of a letter shade the floor of its groove.
    vec2 toLight = normalize(L.xz);
    float rise = L.y / length(L.xz);
    float y0 = surface(xz);
    float shadow = 1.0;
    for (int i = 1; i <= 12; i++) {
      float d = float(i) * 0.025;
      float blocked = surface(xz + toLight * d) - (y0 + d * rise);
      shadow = min(shadow, 1.0 - smoothstep(0.0, 0.012, blocked));
    }

    float NdotL = max(dot(N, L), 0.0);
    float NdotV = max(dot(N, V), 1e-3);
    float NdotH = max(dot(N, H), 0.0);
    float VdotH = max(dot(V, H), 0.0);

    float a = roughness * roughness;
    float F = 0.04 + 0.96 * pow(1.0 - VdotH, 5.0);
    float spec = distribution(NdotH, a) * geometry(NdotV, NdotL, a) * F
      / max(4.0 * NdotV * NdotL, 1e-3);

    // Cook-Torrance: diffuse + specular lobe, directional light.
    vec3 direct = ((1.0 - F) * albedo / PI + spec) * LIGHT_COLOR * NdotL * shadow;
    vec3 ambient = albedo * SKY_COLOR * (0.5 + 0.5 * N.y);
    vec3 color = (direct + ambient) * ao;

    // ACES filmic tone mapping (Narkowicz), then gamma.
    color = clamp((color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14), 0.0, 1.0);
    outColor = vec4(pow(color, vec3(1.0 / 2.2)), 1.0);
  }
`;

const VIEW = mat4.lookAt(
  mat4.create(),
  EYE as unknown as number[],
  [0, 0, 0],
  [0, 0, -1], // up = -Z: the card's top edge is the top of the screen
);

function viewProjection(aspect: number) {
  const projection = mat4.perspective(mat4.create(), FOV, aspect, 0.1, 100);
  return mat4.multiply(mat4.create(), projection, VIEW);
}

// A low sun swinging around the upper left, so every groove is raked from a
// different side as the light moves.
function lightAt(time: number) {
  const azimuth = 2.3 + Math.sin(time * SPEED) * 0.7;
  return [Math.cos(azimuth), LIGHT_ELEVATION, -Math.sin(azimuth)];
}

// Element local x -> world X, local y (top) -> world -Z (far edge), scaled to the slab.
const CARD_MODEL = new Float32Array([
  HALF, 0, 0, 0,
  0, 0, -HALF_H, 0,
  0, 1, 0, 0,
  0, 0, 0, 1,
]);

async function init() {
  const el = canvas.value;
  const card = source.value;
  if (!el || !card || renderer) return;

  const options = { anisotropy: 8, wrapS: "repeat", wrapT: "repeat" } as const;
  const load = (map: string) =>
    loadTexture(resolveAssetUrl(`${props.name}_${map}_2k.jpg`), options);
  // The card is captured as a texture: wait for its font, or the first frame would
  // engrave the fallback font. A failed font load (offline) must not block the slide.
  const font = document.fonts
    .load('600 100px "Cinzel Tight"')
    .catch(() => undefined);
  const [diffuse, normal, rough, ao] = await Promise.all([
    load("diff"),
    load("nor_gl"),
    load("rough"),
    load("ao"),
    font,
  ]);
  if (!el.isConnected) return;

  renderer = glCanvas({
    canvas: el,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    renderMode: "continuous",
    immediate: false,
    vertex,
    fragment,
    attributes: {
      aPos: {
        size: 2,
        data: new Float32Array([
          -HALF, -HALF_H, HALF, -HALF_H, HALF, HALF_H,
          -HALF, -HALF_H, HALF, HALF_H, -HALF, HALF_H,
        ]),
      },
    },
    uniforms: {
      uDiffuse: diffuse,
      uNormal: normal,
      uRough: rough,
      uAo: ao,
      // Live texture captured from the HTML card.
      uCard: { src: card, generateMipmaps: false },
      uCardMvp: ({ canvasResolution }) =>
        mat4.multiply(
          mat4.create(),
          viewProjection(canvasResolution[0] / canvasResolution[1]),
          CARD_MODEL,
        ),
      uLightDir: ({ time }) => lightAt(time),
      uViewProj: ({ canvasResolution }) =>
        viewProjection(canvasResolution[0] / canvasResolution[1]),
    },
    drawMode: "TRIANGLES",
    webglAttributes: { alpha: true, antialias: true, premultipliedAlpha: true },
  });

  renderer.gl.clearColor(0, 0, 0, 0);
  renderer.onAfterRender(({ uniforms }) => {
    // The DOM card follows the slab, so its text stays selectable over the canvas.
    updateElementMatrix(card, uniforms.uCardMvp);
  });
  renderer.render();
  if (active.value) renderer.play();
}

onMounted(init);

onBeforeUnmount(() => {
  renderer?.dispose();
  renderer = null;
});
</script>

<template>
  <div class="decomposition">
    <figure>
      <div class="panel panel--card">
        <div class="card-scale"><EngraveCard /></div>
      </div>
      <figcaption>Profondeur</figcaption>
    </figure>
    <span class="arrow" aria-hidden="true"><lucide-arrow-big-right /></span>
    <figure>
      <div class="panel panel--stone">
        <canvas
          ref="canvas"
          content="drawable"
          role="img"
          aria-label="Texte HTML gravé dans une dalle de pierre, éclairée par une lampe qui se déplace"
        >
          <!-- The card must stay in the drawable subtree to become the texture. -->
          <div ref="source" drawable aria-hidden="true">
            <EngraveCard blur />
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

.panel--stone {
  width: v-bind("`${CARD_W}px`");
  height: v-bind("`${CARD_H}px`");
}

.panel :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
  user-select: text;
}

figcaption {
  color: var(--text-body);
  font-size: 3rem;
  margin-top: 1rem;
  line-height: 1;
}
</style>
