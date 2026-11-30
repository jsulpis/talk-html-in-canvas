<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { resolveAssetUrl, useSlideContext } from "@slidev/client";
import { showOverview } from "@slidev/client/state/storage.ts";
import {
  acesToneMapping,
  createFloatDataTexture,
  glCanvas,
  linearToneMapping,
  loadTexture,
} from "@radiancejs/gl";
import { mat3, mat4 } from "gl-matrix";
import FormCard from "./FormCard.vue";

type Vec3 = [number, number, number];

const props = defineProps<{
  src: string;
  mode?: "lit" | "matcap";
  diffuse?: string;
  form?: boolean;
}>();
const mode = props.mode ?? "lit";
const label =
  mode === "matcap"
    ? "Modèle 3D gris, rendu matcap"
    : "Modèle 3D, rendu avec Radiance";

const canvas = ref<HTMLCanvasElement | null>(null);
let renderer: ReturnType<typeof glCanvas> | null = null;
let observer: ResizeObserver | null = null;
let initializing = false;

const { $nav, $page } = useSlideContext();
const active = computed(
  () => $nav.value.currentSlideNo === $page.value && !showOverview.value,
);
watch(active, (on) => {
  if (!on) return;
  // The canvas is blank again after being hidden, so repaint it.
  requestAnimationFrame(() => renderer?.render());
});

// Models are normalized to the same world height so one fixed camera frames
// both the alpaca and the duck.
const TARGET_HEIGHT = 5.43;

const FOV = (20 * Math.PI) / 180;
const TARGET: Vec3 = [0, 0.06, 0];
const RADIUS = 20;
const START_AZIMUTH = -0.7;
const MAX_ELEVATION = (70 * Math.PI) / 180;

// Orbit camera: azimuth is free, elevation is clamped at 0 so the camera never
// goes below the x/z plane.
let azimuth = START_AZIMUTH;
let elevation = 0;
let dragPointer: number | null = null;
let lastX = 0;
let lastY = 0;

// Textured materials often omit Kd, so the fallback tint must be white.
const DEFAULT_COLOR: Vec3 = [1, 1, 1];
const WHITE = createFloatDataTexture(new Float32Array([1, 1, 1, 1]));

const vertex = /* glsl */ `
  in vec3 aPos;
  in vec3 aNormal;
  in vec3 aColor;
  in vec2 aUV;
  in float aShadow;

  uniform mat4 uViewProj;

  out vec3 vNormal;
  out vec3 vColor;
  out vec2 vUv;
  out float vShadow;

  void main() {
    vNormal = aNormal;
    vColor = aColor;
    vUv = aUV;
    vShadow = aShadow;
    gl_Position = uViewProj * vec4(aPos, 1.0);
  }
`;

const fragment = /* glsl */ `
  in vec3 vNormal;
  in vec3 vColor;
  in vec2 vUv;
  in float vShadow;

  uniform float uMode;
  uniform mat3 uViewRotation;
  uniform sampler2D uDiffuse;
  uniform float uHasDiffuse;

  out vec4 outColor;

  const vec3 KEY_DIR = normalize(vec3(-0.5, 0.75, 0.55));
  const vec3 KEY_COLOR = vec3(1.0, 0.97, 0.92) * 2.7;
  const vec3 RIM_DIR = normalize(vec3(0.7, 0.35, -0.6));
  const vec3 RIM_COLOR = vec3(0.78, 0.87, 1.0) * 1.5;
  const vec3 FILL_DIR = normalize(vec3(0.2, -0.3, 0.9));
  const vec3 FILL_COLOR = vec3(0.62, 0.76, 1.0) * 0.5;

  vec3 light(vec3 N, vec3 L, vec3 color, vec3 albedo) {
    float ndl = max(dot(N, L), 0.0);
    return albedo / 3.14159 * color * ndl;
  }

  // Grey matcap: a studio-lit sphere looked up by the view-space normal.
  vec3 matcap(vec3 n) {
    float up = n.y * 0.5 + 0.5;
    vec3 base = mix(vec3(0.05, 0.05, 0.055), vec3(0.55, 0.56, 0.58), up);
    float key = smoothstep(0.7, 0.0, distance(n.xy, vec2(-0.34, 0.4)));
    float bounce = smoothstep(0.8, 0.1, distance(n.xy, vec2(0.4, -0.35)));
    float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0);
    return base + key * 0.45 + bounce * 0.08 + rim * 0.18;
  }

  void main() {
    // Soft contact shadow drawn as a ground quad. Same soft falloff as the old
    // CSS radial gradient.
    if (vShadow > 0.5) {
      // Same stops as the old CSS gradient (0%, 30%, 50%, 70%), measured to
      // the farthest corner of the box like background-size did.
      float d = length(vUv * 2.0 - 1.0) * inversesqrt(2.0);
      float a = d < 0.3
        ? mix(1.0, 0.2, d / 0.3)
        : d < 0.5
          ? mix(0.2, 0.05, (d - 0.3) / 0.2)
          : d < 0.7
            ? mix(0.05, 0.0, (d - 0.5) / 0.2)
            : 0.0;
      outColor = vec4(0.0, 0.0, 0.0, a);
      return;
    }

    // Lighting is evaluated in view space so the studio setup follows the
    // camera while it orbits.
    vec3 N = normalize(uViewRotation * vNormal);

    if (uMode > 0.5) {
      outColor = vec4(matcap(N), 1.0);
      return;
    }

    vec3 albedo = uHasDiffuse > 0.5 ? texture(uDiffuse, vUv).rgb : vColor;
    vec3 color = albedo * mix(vec3(0.14, 0.17, 0.24), vec3(0.55, 0.63, 0.78), N.y * 0.5 + 0.5);
    color += light(N, KEY_DIR, KEY_COLOR, albedo);
    color += light(N, RIM_DIR, RIM_COLOR, albedo);
    color += light(N, FILL_DIR, FILL_COLOR, albedo);

    outColor = vec4(color, 1.0);
  }
`;

function parseMtl(text: string) {
  const materials = new Map<string, Vec3>();
  let diffuseMap = "";
  let current = "";
  for (const line of text.split("\n")) {
    const parts = line.trim().split(/\s+/);
    if (parts[0] === "newmtl") current = parts[1];
    else if (parts[0] === "Kd" && current) {
      materials.set(current, [
        Number(parts[1]),
        Number(parts[2]),
        Number(parts[3]),
      ]);
    } else if (parts[0] === "map_Kd") {
      diffuseMap = parts[parts.length - 1];
    }
  }
  return { materials, diffuseMap };
}

// The models are small, so a tiny fan triangulation of the OBJ is all we need:
// no loader dependency, and normals/UVs are already exported.
function buildModel(text: string, materials: Map<string, Vec3>) {
  const verts: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const faces: Array<{
    v: number[];
    t: number[];
    n: number[];
    color: Vec3;
  }> = [];
  let color = DEFAULT_COLOR;

  for (const line of text.split("\n")) {
    const parts = line.trim().split(/\s+/);
    if (parts[0] === "v") {
      verts.push(Number(parts[1]), Number(parts[2]), Number(parts[3]));
    } else if (parts[0] === "vn") {
      normals.push(Number(parts[1]), Number(parts[2]), Number(parts[3]));
    } else if (parts[0] === "vt") {
      uvs.push(Number(parts[1]), Number(parts[2]));
    } else if (parts[0] === "usemtl") {
      color = materials.get(parts[1]) ?? DEFAULT_COLOR;
    } else if (parts[0] === "f") {
      const v: number[] = [];
      const t: number[] = [];
      const n: number[] = [];
      for (const part of parts.slice(1)) {
        const [vi, ti, ni] = part.split("/");
        v.push(Number(vi) - 1);
        t.push(ti ? Number(ti) - 1 : -1);
        n.push(ni ? Number(ni) - 1 : -1);
      }
      faces.push({ v, t, n, color });
    }
  }

  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity;
  let maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;
  for (let i = 0; i < verts.length; i += 3) {
    minX = Math.min(minX, verts[i]);
    maxX = Math.max(maxX, verts[i]);
    minY = Math.min(minY, verts[i + 1]);
    maxY = Math.max(maxY, verts[i + 1]);
    minZ = Math.min(minZ, verts[i + 2]);
    maxZ = Math.max(maxZ, verts[i + 2]);
  }
  const center: Vec3 = [
    (minX + maxX) / 2,
    (minY + maxY) / 2,
    (minZ + maxZ) / 2,
  ];
  const scale = TARGET_HEIGHT / (maxY - minY);

  const positions: number[] = [];
  const normalData: number[] = [];
  const colors: number[] = [];
  const uvData: number[] = [];
  const shadowData: number[] = [];

  const push = (v: number, t: number, n: number, c: Vec3) => {
    positions.push(
      (verts[v * 3] - center[0]) * scale,
      (verts[v * 3 + 1] - center[1]) * scale,
      (verts[v * 3 + 2] - center[2]) * scale,
    );
    if (n >= 0)
      normalData.push(normals[n * 3], normals[n * 3 + 1], normals[n * 3 + 2]);
    else normalData.push(0, 1, 0);
    if (t >= 0) uvData.push(uvs[t * 2], uvs[t * 2 + 1]);
    else uvData.push(0, 0);
    colors.push(...c);
    shadowData.push(0);
  };

  for (const face of faces) {
    for (let i = 1; i < face.v.length - 1; i++) {
      push(face.v[0], face.t[0], face.n[0], face.color);
      push(face.v[i], face.t[i], face.n[i], face.color);
      push(face.v[i + 1], face.t[i + 1], face.n[i + 1], face.color);
    }
  }

  // Soft contact shadow: a horizontal quad under the model, in the same draw
  // call so it is carried by the camera like the rest of the scene.
  const shadowY = -TARGET_HEIGHT / 2 - 0.01;
  const halfWidth = 5;
  const halfDepth = 4.5;
  const quad = [
    [-halfWidth, -halfDepth, 0, 0],
    [-halfWidth, halfDepth, 0, 1],
    [halfWidth, halfDepth, 1, 1],
    [-halfWidth, -halfDepth, 0, 0],
    [halfWidth, halfDepth, 1, 1],
    [halfWidth, -halfDepth, 1, 0],
  ];
  for (const [x, z, u, v] of quad) {
    positions.push(x, shadowY, z);
    normalData.push(0, 1, 0);
    colors.push(1, 1, 1);
    uvData.push(u, v);
    shadowData.push(1);
  }

  return {
    positions,
    normals: normalData,
    colors,
    uvs: uvData,
    shadow: shadowData,
  };
}

// The camera orbits the model, so the view matrix is rebuilt from the current
// azimuth/elevation.
const VIEW = mat4.create();
const EYE: Vec3 = [0, 0, 0];
const UP: Vec3 = [0, 1, 0];

function view() {
  const r = RADIUS * Math.cos(elevation);
  EYE[0] = TARGET[0] + r * Math.sin(azimuth);
  EYE[1] = TARGET[1] + RADIUS * Math.sin(elevation);
  EYE[2] = TARGET[2] + r * Math.cos(azimuth);
  return mat4.lookAt(VIEW, EYE, TARGET, UP);
}

function viewRotation() {
  return mat3.fromMat4(mat3.create(), view());
}

function viewProjection(aspect: number) {
  const projection = mat4.perspective(mat4.create(), FOV, aspect, 0.1, 100);
  return mat4.multiply(mat4.create(), projection, view());
}

function onPointerDown(event: PointerEvent) {
  if (!renderer || event.button !== 0) return;
  // Keep form controls (rendered inside the canvas in the HTML-in-canvas demo)
  // fully usable: only the surrounding area starts a drag.
  if (
    (event.target as Element).closest(
      "input, button, select, textarea, label, a",
    )
  )
    return;
  dragPointer = event.pointerId;
  lastX = event.clientX;
  lastY = event.clientY;
  canvas.value?.setPointerCapture(event.pointerId);
}

function onPointerMove(event: PointerEvent) {
  const el = canvas.value;
  if (!renderer || !el || event.pointerId !== dragPointer) return;
  // A pointerup can be missed (e.g. the slide is hidden mid-drag).
  if (event.buttons === 0) {
    dragPointer = null;
    return;
  }
  const turn = Math.PI * 2 / el.clientHeight;
  azimuth -= (event.clientX - lastX) * turn;
  elevation = Math.min(
    MAX_ELEVATION,
    Math.max(0, elevation + (event.clientY - lastY) * turn),
  );
  lastX = event.clientX;
  lastY = event.clientY;
  renderer.render();
}

function endDrag(event: PointerEvent) {
  if (event.pointerId === dragPointer) dragPointer = null;
}

async function init() {
  const el = canvas.value;
  // Slidev mounts hidden slides at 0x0, so wait for a real size instead of
  // initializing the WebGL pipeline against an empty canvas.
  if (!el || renderer || initializing || !el.clientWidth || !el.clientHeight)
    return;
  initializing = true;

  try {
    const src = resolveAssetUrl(props.src);
    const obj = await fetch(src).then((response) => response.text());
    const dir = src.slice(0, src.lastIndexOf("/") + 1);
    const mtlName = obj.match(/^mtllib\s+(.+)$/m)?.[1]?.trim();
    const mtl = mtlName
      ? await fetch(dir + mtlName).then((response) => response.text())
      : "";

    const { materials, diffuseMap } = parseMtl(mtl);
    const model = buildModel(obj, materials);
    const mapUrl = props.diffuse
      ? resolveAssetUrl(props.diffuse)
      : diffuseMap
        ? dir + diffuseMap
        : "";
    const diffuse = mapUrl
      ? await loadTexture(mapUrl, { colorSpace: "srgb" })
      : null;
    const formEl = props.form ? el.querySelector<HTMLFormElement>("form") : null;
    if (!el.isConnected || !el.clientWidth || !el.clientHeight) return;
    const texture = formEl ? { src: formEl, generateMipmaps: false } : diffuse;

    renderer = glCanvas({
      canvas: el,
      dpr: Math.min(window.devicePixelRatio || 1, 2),
      immediate: false,
      vertex,
      fragment,
      attributes: {
        aPos: { size: 3, data: new Float32Array(model.positions) },
        aNormal: { size: 3, data: new Float32Array(model.normals) },
        aColor: { size: 3, data: new Float32Array(model.colors) },
        aUV: { size: 2, data: new Float32Array(model.uvs) },
        aShadow: { size: 1, data: new Float32Array(model.shadow) },
      },
      uniforms: {
        uMode: { lit: 0, matcap: 1 }[mode],
        uViewRotation: viewRotation,
        uDiffuse: texture ?? WHITE,
        uHasDiffuse: texture ? 1 : 0,
        uViewProj: ({ canvasResolution }) =>
          viewProjection(canvasResolution[0] / canvasResolution[1]),
      },
      depthTest: true,
      blending: "normal",
      drawMode: "TRIANGLES",
      webglAttributes: {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
      },
      postEffects: [
        mode === "lit"
          ? acesToneMapping({ exposure: 1.15 })
          : linearToneMapping(),
      ],
    });

    renderer.gl.clearColor(0, 0, 0, 0);
    renderer.render();
    if (formEl) document.fonts.ready.then(() => el.requestPaint?.());
  } finally {
    initializing = false;
  }
}

onMounted(() => {
  const el = canvas.value;
  if (!el) return;

  observer = new ResizeObserver(() => {
    if (!el.clientWidth || !el.clientHeight) return;
    if (!renderer) return init();
    renderer.setSize({
      width: Math.round(el.clientWidth * renderer.dpr),
      height: Math.round(el.clientHeight * renderer.dpr),
    });
  });
  observer.observe(el);
  init();
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
  renderer?.dispose();
  renderer = null;
});
</script>

<template>
  <canvas
    ref="canvas"
    class="model-canvas"
    role="img"
    :aria-label="label"
    :content="form ? 'drawable' : undefined"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="endDrag"
    @pointercancel="endDrag"
  >
    <FormCard v-if="form" drawable />
  </canvas>
</template>

<style scoped>
.model-canvas {
  margin-inline: auto;
  width: min(1100px, 100%);
  /* Keep a stable height: the bitmap drops to 0×0 while the slide is hidden,
     and without this the canvas would keep an intrinsic height of 0. */
  aspect-ratio: 2 / 1;
  cursor: grab;
}

.model-canvas:active {
  cursor: grabbing;
}
</style>
