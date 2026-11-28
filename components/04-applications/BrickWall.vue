<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { resolveAssetUrl, useSlideContext } from "@slidev/client";
import { showOverview } from "@slidev/client/state/storage.ts";
import { glCanvas, loadTexture, updateElementMatrix } from "@radiancejs/gl";
import { mat4 } from "gl-matrix";

import BrickCard from "./BrickCard.vue";

const props = withDefaults(
  defineProps<{ name: string; res?: string; faceOn?: boolean }>(),
  {
    res: "2k",
    faceOn: false,
  },
);

const canvas = ref<HTMLCanvasElement | null>(null);
const source = ref<HTMLElement | null>(null);
let renderer: ReturnType<typeof glCanvas> | null = null;

const { $nav, $page } = useSlideContext();
const active = computed(
  () => $nav.value.currentSlideNo === $page.value && !showOverview.value,
);
watch(active, (on) => (on ? renderer?.play() : renderer?.pause()));

const FOV = (28 * Math.PI) / 180;
const HALF_W = 1.0;
const HALF_H = 0.8;
// Face-on: straight above the wall, just far enough for it to fill the panel
// (which then needs the plane's 5/4 ratio, like the stone slide).
const EYE = props.faceOn
  ? ([0, HALF_H / Math.tan(FOV / 2), 0] as const)
  : ([0, 2.0, 1.75] as const);
const TARGET = [0, 0, props.faceOn ? 0 : -0.15];
const UP = props.faceOn ? [0, 0, -1] : [0, 1, 0];
const UV_SCALE = 0.55; // texture tiles per world unit; the texture is seamless
const LIGHT_ELEVATION = 0.4; // y component of the light direction: low = raking light
const NORMAL_STRENGTH = 1.99;
const SPEED = 0.0006;
const RELIEF = 0.08; // height of the displacement map, in world units
const SEGMENTS = 256; // grid resolution: one vertex every ~8 mm
// The painted letters are glossier than the raw brick: the text mask lowers the roughness.
const PAINT_GLOSS = props.faceOn ? 1.0 : 0.0;

const vertex = /* glsl */ `
  in vec3 aPos;

  uniform mat4 uViewProj;
  uniform sampler2D uDisp;

  out vec3 vWorld;
  out vec3 vNormal;

  const float UV_SCALE = ${UV_SCALE};
  const float RELIEF = ${RELIEF};
  const float EPS = 1.0 / (1024.0 * UV_SCALE); // one displacement texel

  // Same UVs as the fragment shader: world X -> U, world -Z -> V.
  float height(vec2 pos) {
    return texture(uDisp, vec2(pos.x, -pos.y) * UV_SCALE).r;
  }

  void main() {
    // The plane is a heightfield: the displacement map raises the bricks and digs
    // the mortar joints, so the relief comes from the geometry itself.
    float h = height(aPos.xy);
    float hx = (height(aPos.xy + vec2(EPS, 0.0)) - height(aPos.xy - vec2(EPS, 0.0))) / (2.0 * EPS);
    float hy = (height(aPos.xy + vec2(0.0, EPS)) - height(aPos.xy - vec2(0.0, EPS))) / (2.0 * EPS);

    // Heightfield gradient; local +y is world -Z.
    vNormal = normalize(vec3(-RELIEF * hx, 1.0, RELIEF * hy));

    vWorld = vec3(aPos.x, h * RELIEF, aPos.y);
    gl_Position = uViewProj * vec4(vWorld, 1.0);
  }
`;

const fragment = /* glsl */ `
  in vec3 vWorld;
  in vec3 vNormal;

  uniform sampler2D uDiffuse;
  uniform sampler2D uNormal;
  uniform sampler2D uRough;
  uniform sampler2D uAo;
  uniform sampler2D uText;
  uniform vec3 uLightDir;

  out vec4 outColor;

  const vec3 EYE = vec3(${EYE[0]}, ${EYE[1]}, ${EYE[2]});
  const vec3 LIGHT_COLOR = vec3(1.0, 0.9, 0.75) * 4.5;
  const vec3 SKY_COLOR = vec3(0.55, 0.65, 0.8) * 0.5;
  const float PI = 3.14159265;

  // GGX normal distribution.
  float distribution(float NdotH, float a) {
    float a2 = a * a;
    float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
    return a2 / (PI * d * d);
  }

  // Smith / Schlick-GGX geometry term.
  float geometry(float NdotV, float NdotL, float a) {
    float k = (a + 1.0) * (a + 1.0) / 8.0;
    float gv = NdotV / (NdotV * (1.0 - k) + k);
    float gl = NdotL / (NdotL * (1.0 - k) + k);
    return gv * gl;
  }

  void main() {
    // World X -> U, world -Z (far edge) -> V: the texture is seamless, so it repeats.
    vec2 uv = vec2(vWorld.x, -vWorld.z) * ${UV_SCALE};

    vec3 base = texture(uDiffuse, uv).rgb; // sRGB, blended before the linear conversion

    // HTML texture covering the whole plane (its top edge is the far edge). Its colour is
    // blended with the brick, and its coverage also lowers the roughness: the paint is glossy.
    // Overlay (sRGB, like an image editor): white text doubles the dark tones, so the grain
    // is amplified inside the letters instead of being washed out by an additive white.
    vec2 htmlUv = vec2(vWorld.x / ${(2 * HALF_W).toFixed(3)} + 0.5, 0.5 - vWorld.z / ${(2 * HALF_H).toFixed(3)});
    vec3 textTexel = texture(uText, htmlUv).rgb;
    float coverage = max(textTexel.r, max(textTexel.g, textTexel.b));
    vec3 textColor = textTexel / max(coverage, 1e-3);
    vec3 overlay = mix(
      2.0 * base * textColor,
      1.0 - 2.0 * (1.0 - base) * (1.0 - textColor),
      step(0.5, base)
    );
    vec3 blended = mix(base, overlay, coverage);
    // Overlay alone turns the white into saturated orange: pull the letters back toward a
    // pale tone (desaturate + a light screen) while keeping the overlay's contrast.
    float blendedLuma = dot(blended, vec3(0.2126, 0.7152, 0.0722));
    blended = mix(blended, vec3(blendedLuma), 0.55 * coverage);
    blended = 1.0 - (1.0 - blended) * (1.0 - 0.3 * textColor * coverage);
    vec3 albedo = pow(blended, vec3(2.2));
    float roughness = clamp(texture(uRough, uv).r, 0.08, 1.0);
    roughness = mix(roughness, 0.08, coverage * ${PAINT_GLOSS.toFixed(1)});
    float ao = texture(uAo, uv).r;

    // Geometric normal from the displaced heightfield, plus fine surface detail
    // from the tangent-space map (tangent = +X, bitangent = -Z).
    vec3 t = texture(uNormal, uv).xyz * 2.0 - 1.0;
    vec3 N = normalize(normalize(vNormal) + vec3(t.x * ${NORMAL_STRENGTH}, 0.0, -t.y * ${NORMAL_STRENGTH}));

    vec3 L = normalize(uLightDir);
    vec3 V = normalize(EYE - vWorld);
    vec3 H = normalize(L + V);

    float NdotL = max(dot(N, L), 0.0);
    float NdotV = max(dot(N, V), 1e-3);
    float NdotH = max(dot(N, H), 0.0);
    float VdotH = max(dot(V, H), 0.0);

    float a = roughness * roughness;
    float F = 0.04 + 0.96 * pow(1.0 - VdotH, 5.0);
    float spec = distribution(NdotH, a) * geometry(NdotV, NdotL, a) * F
      / max(4.0 * NdotV * NdotL, 1e-3);

    // Cook-Torrance: diffuse + specular lobe, directional light.
    vec3 radiance = LIGHT_COLOR;
    vec3 direct = ((1.0 - F) * albedo / PI + spec) * radiance * NdotL;

    // Sky fill: diffuse from above + a faint sheen at grazing angles, both occluded by the AO map.
    vec3 ambient = (albedo * SKY_COLOR * (0.5 + 0.5 * N.y) +
      SKY_COLOR * 0.04 * pow(1.0 - NdotV, 5.0)) * ao;

    vec3 color = direct * ao + ambient;

    // ACES filmic tone mapping (Narkowicz), then gamma.
    color = clamp((color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14), 0.0, 1.0);
    outColor = vec4(pow(color, vec3(1.0 / 2.2)), 1.0);
  }
`;

const VIEW = mat4.lookAt(
  mat4.create(),
  EYE as unknown as number[],
  TARGET,
  UP,
);

function viewProjection(aspect: number) {
  const projection = mat4.perspective(mat4.create(), FOV, aspect, 0.1, 100);
  return mat4.multiply(mat4.create(), projection, VIEW);
}

// Face-on: same low sun as the stone slide, swinging around the upper left, so
// the relief is raked from a different side as the light moves.
const FACE_ON_LIGHT_SPEED = 0.0015;

function lightAt(time: number) {
  if (props.faceOn) {
    const azimuth = 4 + Math.sin(time * FACE_ON_LIGHT_SPEED) * .7;
    // Almost in the plane of the wall, just above it: maximum raking.
    return [Math.cos(azimuth), 0.2, -Math.sin(azimuth)];
  }
  // A low sun swinging from the right to the left past the far edge: it rakes the grain
  // from a different side every moment, and glares back at the camera in the middle.
  const azimuth = Math.PI / 2 + Math.sin(time * SPEED) * .5;
  return [Math.cos(azimuth), LIGHT_ELEVATION, -Math.sin(azimuth)];
}

// Element local x -> world X, local y (top) -> world -Z (far edge), scaled to the plane.
const TEXT_MODEL = new Float32Array([
  HALF_W, 0, 0, 0,
  0, 0, -HALF_H, 0,
  0, 1, 0, 0,
  0, 0, 0, 1,
]);

// Subdivided grid: enough vertices for the displacement map to shape each brick.
function buildPlane(segments: number) {
  const positions: number[] = [];
  const stepX = (2 * HALF_W) / segments;
  const stepY = (2 * HALF_H) / segments;

  const push = (x: number, y: number) => positions.push(x, y, 0);

  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++) {
      const x0 = -HALF_W + i * stepX;
      const y0 = -HALF_H + j * stepY;
      const x1 = x0 + stepX;
      const y1 = y0 + stepY;
      push(x0, y0);
      push(x1, y0);
      push(x1, y1);
      push(x0, y0);
      push(x1, y1);
      push(x0, y1);
    }
  }
  return positions;
}

async function init() {
  const el = canvas.value;
  const text = source.value;
  if (!el || !text || renderer) return;

  const options = {
    anisotropy: 8,
    wrapS: "repeat",
    wrapT: "repeat",
  } as const;
  const load = (map: string) =>
    loadTexture(resolveAssetUrl(`${props.name}_${map}_${props.res}.jpg`), options);
  const [diffuse, normal, rough, ao, disp] = await Promise.all([
    load("diff"),
    load("nor_gl"),
    load("rough"),
    load("ao"),
    load("disp"),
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
        size: 3,
        data: new Float32Array(buildPlane(SEGMENTS)),
      },
    },
    uniforms: {
      uDiffuse: diffuse,
      uNormal: normal,
      uRough: rough,
      uAo: ao,
      uDisp: disp,
      // Live texture captured from the HTML element.
      uText: { src: text, anisotropy: 8 },
      uTextMvp: ({ canvasResolution }) =>
        mat4.multiply(
          mat4.create(),
          viewProjection(canvasResolution[0] / canvasResolution[1]),
          TEXT_MODEL,
        ),
      uLightDir: ({ time }) => lightAt(time),
      uViewProj: ({ canvasResolution }) =>
        viewProjection(canvasResolution[0] / canvasResolution[1]),
    },
    depthTest: true,
    drawMode: "TRIANGLES",
    webglAttributes: {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
    },
  });

  renderer.gl.clearColor(0, 0, 0, 0);
  renderer.onAfterRender(({ uniforms }) => {
    // The DOM text follows the quad, so it stays selectable over the canvas.
    updateElementMatrix(text, uniforms.uTextMvp);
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
  <canvas ref="canvas" content="drawable" class="brick-canvas">
    <!-- Must stay in the drawable subtree to become the texture. -->
    <div ref="source" drawable class="brick-texture">
      <BrickCard />
    </div>
  </canvas>
</template>

<style scoped>
/* Full-bleed at the bottom of the slide: the board is cropped by the slide edges. */
.brick-canvas {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 820px;
  user-select: text;
}

/* Same size as the 5/4 plane (see BrickCard): this element is the texture. */
.brick-texture {
  width: 1280px;
  height: 1024px;
}
</style>
