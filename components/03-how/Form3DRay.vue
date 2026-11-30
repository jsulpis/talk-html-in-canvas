<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useSlideContext } from "@slidev/client";
import { showOverview } from "@slidev/client/state/storage.ts";
import { glCanvas, updateElementMatrix } from "@radiancejs/gl";
import { mat4, vec4 } from "gl-matrix";

import FormCard from "../shared/FormCard.vue";

// updateGeometry={false}: the card is drawn only, hit testing stays untouched.
const props = withDefaults(defineProps<{ updateGeometry?: boolean }>(), {
  updateGeometry: true,
});

const canvas = ref<HTMLCanvasElement | null>(null);

const { $nav, $page } = useSlideContext();
const nearby = computed(
  () => Math.abs($nav.value.currentSlideNo - $page.value) <= 1,
);
const active = computed(() => nearby.value && !showOverview.value);

const FOV = Math.PI / 4.5;
const CAMERA_Z = 5;
const CARD_HEIGHT = Math.tan(FOV / 2) * 5 * (432 / 760) * 0.8;
const HALF_THICKNESS = CARD_HEIGHT * 0.4;
// The raytraced box keeps the same outer size as the cube slab: `size` is the
// flat face and the corners bulge by this radius.
const CORNER_RADIUS = HALF_THICKNESS * 0.3;
const FLOOR_GAP = CARD_HEIGHT * 0.27;
const AO_STRENGTH = 0.4;

// The box is scaled down when the canvas gets narrow, so it never runs past
// the frame: these are the NDC half extents it may reach (1 = canvas edge).
const MAX_NDC_X = 0.76;
const MAX_NDC_Y = 0.9;

// Eye above the box, looking down at the floor like the Shadertoy.
const VIEW = mat4.lookAt(
  mat4.create(),
  [4, 1.5, CAMERA_Z],
  [0, 0, 0],
  [0, 1, 0],
);
const INVERSE_VIEW = mat4.invert(mat4.create(), VIEW);
const CAMERA_POSITION = [INVERSE_VIEW[12], INVERSE_VIEW[13], INVERSE_VIEW[14]];

function viewProjection(width: number, height: number) {
  const projection = mat4.perspective(mat4.create(), FOV, width / height, 0.1, 100);
  return mat4.multiply(mat4.create(), projection, VIEW);
}

// Same sway as the Radiance example: the slab floats and turns gently.
function swayPose(time: number) {
  const seconds = time / 2000;
  const pose = mat4.create();
  mat4.translate(pose, pose, [0, Math.sin(seconds * 1.2) * 0.1, 0]);
  mat4.rotateY(pose, pose, Math.sin(seconds * 0.6) * 0.05);
  mat4.rotateX(pose, pose, Math.sin(seconds * 0.9) * 0.1);
  return pose;
}

// The form's height at mount is the reference: a taller form (error line) then
// grows the box instead of stretching the texture over a narrower card.
let baseHeight = 0;

function halfSize(form: HTMLElement) {
  if (!baseHeight) baseHeight = form.offsetHeight;
  const scale = CARD_HEIGHT / baseHeight;
  return [
    form.offsetWidth * scale,
    form.offsetHeight * scale,
    HALF_THICKNESS,
  ];
}

// Uniform scale keeping the box inside the canvas, whatever its aspect.
// Without it a wide form is clipped by narrow canvases.
function fitScale(form: HTMLElement, width: number, height: number) {
  const [x, y, z] = halfSize(form);
  const vp = viewProjection(width, height);
  const corner = vec4.create();
  let maxX = 0;
  let maxY = 0;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        vec4.set(corner, sx * x, sy * y, sz * z, 1);
        vec4.transformMat4(corner, corner, vp);
        maxX = Math.max(maxX, Math.abs(corner[0] / corner[3]));
        maxY = Math.max(maxY, Math.abs(corner[1] / corner[3]));
      }
    }
  }
  return Math.min(1, MAX_NDC_X / maxX, MAX_NDC_Y / maxY);
}

function boxModel(
  form: HTMLElement,
  time: number,
  width: number,
  height: number,
) {
  const scale = fitScale(form, width, height);
  return mat4.scale(mat4.create(), swayPose(time), [scale, scale, scale]);
}

// Flat faces of the rounded box, inset by the corner radius.
function boxSize(form: HTMLElement) {
  const [x, y, z] = halfSize(form);
  return [x - CORNER_RADIUS, y - CORNER_RADIUS, z - CORNER_RADIUS];
}

// The DOM form sits on the flat front face, so hit testing matches the texture.
function frontModel(
  form: HTMLElement,
  time: number,
  width: number,
  height: number,
) {
  const [x, y, z] = boxSize(form);
  const plane = mat4.fromScaling(mat4.create(), [x, y, 1]);
  mat4.translate(plane, plane, [0, 0, z + CORNER_RADIUS]);
  return mat4.multiply(
    mat4.create(),
    boxModel(form, time, width, height),
    plane,
  );
}

const vertex = /* glsl */ `
  in vec3 aPosition;

  void main() {
    gl_Position = vec4(aPosition, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uTexture;
  uniform mat4 uInverseViewProjection;
  uniform mat4 uBoxModel;
  uniform mat4 uBoxInverse;
  uniform vec3 uCameraPosition;
  uniform vec3 uBoxSize;
  uniform vec3 uBoxRadius;
  uniform float uCornerRadius;
  uniform float uFloorY;
  uniform vec2 uCanvasResolution;

  out vec4 outColor;

  const float TAU = 6.28318530718;
  const float CARD_HEIGHT = ${CARD_HEIGHT.toFixed(6)};
  const vec3 LIGHT = normalize(vec3(0.35, .6, 0.45));

  // Intersection with a rounded box, by Inigo Quilez.
  // https://iquilezles.org/articles/intersectors
  // Tests one corner sphere and three edge cylinders, then the flat faces.
  float roundedBoxIntersect(vec3 ro, vec3 rd, vec3 size, float rad) {
    vec3 m = 1.0 / rd;
    vec3 n = m * ro;
    vec3 k = abs(m) * (size + rad);
    vec3 t1 = -n - k;
    vec3 t2 = -n + k;
    float tN = max(max(t1.x, t1.y), t1.z);
    float tF = min(min(t2.x, t2.y), t2.z);
    if (tN > tF || tF < 0.0) return -1.0;
    float t = tN;

    // Convert to the first octant.
    vec3 pos = ro + t * rd;
    vec3 s = sign(pos);
    ro *= s;
    rd *= s;
    pos *= s;

    // Flat faces.
    pos -= size;
    pos = max(pos.xyz, pos.yzx);
    if (min(min(pos.x, pos.y), pos.z) < 0.0) return t;

    vec3 oc = ro - size;
    vec3 dd = rd * rd;
    vec3 oo = oc * oc;
    vec3 od = oc * rd;
    float ra2 = rad * rad;

    t = 1e30;

    // Corner sphere. The ray is not unit length in box space, so divide by
    // dot(rd, rd) like the edge cylinders below.
    {
      float a = dot(rd, rd);
      float b = od.x + od.y + od.z;
      float c = oo.x + oo.y + oo.z - ra2;
      float h = b * b - a * c;
      if (h > 0.0) t = (-b - sqrt(h)) / a;
    }

    // Edge X.
    {
      float a = dd.y + dd.z;
      float b = od.y + od.z;
      float c = oo.y + oo.z - ra2;
      float h = b * b - a * c;
      if (h > 0.0) {
        h = (-b - sqrt(h)) / a;
        if (h > 0.0 && h < t && abs(ro.x + rd.x * h) < size.x) t = h;
      }
    }
    // Edge Y.
    {
      float a = dd.z + dd.x;
      float b = od.z + od.x;
      float c = oo.z + oo.x - ra2;
      float h = b * b - a * c;
      if (h > 0.0) {
        h = (-b - sqrt(h)) / a;
        if (h > 0.0 && h < t && abs(ro.y + rd.y * h) < size.y) t = h;
      }
    }
    // Edge Z.
    {
      float a = dd.x + dd.y;
      float b = od.x + od.y;
      float c = oo.x + oo.y - ra2;
      float h = b * b - a * c;
      if (h > 0.0) {
        h = (-b - sqrt(h)) / a;
        if (h > 0.0 && h < t && abs(ro.z + rd.z * h) < size.z) t = h;
      }
    }

    return t > 1e29 ? -1.0 : t;
  }

  // Normal of the rounded box. Flat faces have no radial offset, so fall back
  // to the face axis (normalize(0) would be NaN).
  vec3 roundedBoxNormal(vec3 q, vec3 size) {
    vec3 d = q - clamp(q, -size, size);
    if (dot(d, d) > 1e-10) return normalize(d);

    vec3 m = abs(abs(q) - size);
    if (m.x <= m.y && m.x <= m.z) return vec3(sign(q.x), 0.0, 0.0);
    if (m.y <= m.z) return vec3(0.0, sign(q.y), 0.0);
    return vec3(0.0, 0.0, sign(q.z));
  }

  // Analytical box occlusion, by Inigo Quilez.
  // https://iquilezles.org/articles/boxocclusion
  float boxOcclusion(vec3 pos, vec3 nor, mat4 txx, vec3 rad) {
    vec3 p = (txx * vec4(pos, 1.0)).xyz;
    vec3 n = (txx * vec4(nor, 0.0)).xyz;

    vec3 f = rad * sign(p);
    vec3 s = sign(rad - abs(p));

    vec3 v0 = normalize(vec3( 1.0,  1.0, -1.0) * f - p);
    vec3 v1 = normalize(vec3( 1.0,  s.x,  s.x) * f - p);
    vec3 v2 = normalize(vec3( 1.0, -1.0,  1.0) * f - p);
    vec3 v3 = normalize(vec3( s.z,  s.z,  1.0) * f - p);
    vec3 v4 = normalize(vec3(-1.0,  1.0,  1.0) * f - p);
    vec3 v5 = normalize(vec3( s.y,  1.0,  s.y) * f - p);

    return abs(
      dot(n, normalize(cross(v0, v1))) * acos(clamp(dot(v0, v1), -1.0, 1.0)) +
      dot(n, normalize(cross(v1, v2))) * acos(clamp(dot(v1, v2), -1.0, 1.0)) +
      dot(n, normalize(cross(v2, v3))) * acos(clamp(dot(v2, v3), -1.0, 1.0)) +
      dot(n, normalize(cross(v3, v4))) * acos(clamp(dot(v3, v4), -1.0, 1.0)) +
      dot(n, normalize(cross(v4, v5))) * acos(clamp(dot(v4, v5), -1.0, 1.0)) +
      dot(n, normalize(cross(v5, v0))) * acos(clamp(dot(v5, v0), -1.0, 1.0))
    ) / TAU;
  }

  void main() {
    vec2 ndc = (2.0 * gl_FragCoord.xy - uCanvasResolution) / uCanvasResolution;
    vec4 far = uInverseViewProjection * vec4(ndc, 1.0, 1.0);
    vec3 ro = uCameraPosition;
    vec3 rd = normalize(far.xyz / far.w - ro);

    // Ray in box space (uniform scale, so the rounding stays circular).
    vec3 roo = (uBoxInverse * vec4(ro, 1.0)).xyz / CARD_HEIGHT;
    vec3 rdd = (uBoxInverse * vec4(rd, 0.0)).xyz / CARD_HEIGHT;
    float tBox = roundedBoxIntersect(roo, rdd, uBoxSize, uCornerRadius);

    float tFloor = (uFloorY - ro.y) / rd.y;
    bool floorFirst = tFloor > 0.0 && (tBox < 0.0 || tFloor < tBox);

    if (floorFirst) {
      // Occlusion of the invisible floor by the slab itself.
      vec3 pos = ro + tFloor * rd;
      float occ = boxOcclusion(pos, vec3(0.0, 1.0, 0.0), uBoxInverse, uBoxRadius);

      // Fade it out at the canvas border, so the floor never shows its edges.
      vec2 uv = gl_FragCoord.xy / uCanvasResolution;
      vec2 edge = min(uv, 1.0 - uv);
      float fade =
        smoothstep(0.0, 0.22, edge.x) * smoothstep(0.0, 0.22, edge.y) *
        (1.0 - smoothstep(5.5, 7.5, length(pos.xz)));

      outColor = vec4(0.0, 0.0, 0.0, clamp(occ, 0.0, 1.0) * ${AO_STRENGTH.toFixed(2)} * fade);
      return;
    }

    if (tBox < 0.0) discard;

    vec3 q = roo + tBox * rdd;
    vec3 norBox = roundedBoxNormal(q, uBoxSize);
    vec3 nor = normalize(mat3(uBoxModel) * norBox);

    // The form covers the flat front face; the rim is white, fading into the
    // shaded sides without sampling the texture over the rounded edge.
    vec2 uv = q.xy / (2.05 * uBoxSize.xy) + 0.5;
    vec4 tex = texture(uTexture, uv);
    float shade = 0.6 + 0.45 * max(dot(nor, LIGHT), 0.0);
    float rim = smoothstep(0.5, 0.999, norBox.z);
    vec3 col = norBox.z > 0.999 ? tex.rgb : mix(vec3(shade), vec3(1.0), rim);

    outColor = vec4(col, 1.0);
  }
`;

let renderer: ReturnType<typeof glCanvas>;
let observer: ResizeObserver | null = null;
let form: HTMLElement | null = null;

const repaint = () => {
  canvas.value?.requestPaint?.();
  requestAnimationFrame(() => canvas.value?.requestPaint?.());
};

function init() {
  const el = canvas.value;
  // Slidev mounts the slide while it is still hidden, so wait for a real size.
  if (!el || renderer || !el.clientWidth || !el.clientHeight) return;

  form = el.querySelector<HTMLElement>("form");
  if (!form) return;
  baseHeight = form.offsetHeight;

  renderer = glCanvas({
    canvas: el,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    renderMode: "continuous",
    immediate: false,
    vertex,
    fragment,
    uniforms: {
      uTexture: { src: form, generateMipmaps: false },
      uInverseViewProjection: ({ canvasResolution }) =>
        mat4.invert(
          mat4.create(),
          viewProjection(canvasResolution[0], canvasResolution[1]),
        ),
      uBoxModel: ({ time, canvasResolution }) =>
        boxModel(form!, time, canvasResolution[0], canvasResolution[1]),
      uBoxInverse: ({ time, canvasResolution }) =>
        mat4.invert(
          mat4.create(),
          boxModel(form!, time, canvasResolution[0], canvasResolution[1]),
        ),
      uCameraPosition: CAMERA_POSITION,
      uBoxSize: () => boxSize(form!).map((v) => v / CARD_HEIGHT),
      uBoxRadius: () => halfSize(form!),
      uCornerRadius: CORNER_RADIUS / CARD_HEIGHT,
      uFloorY: ({ canvasResolution }) =>
        -(halfSize(form!)[1] + FLOOR_GAP) *
        fitScale(form!, canvasResolution[0], canvasResolution[1]),
      uCanvasResolution: ({ canvasResolution }) => canvasResolution,
      uFormMvpMatrix: ({ time, canvasResolution }) =>
        mat4.multiply(
          mat4.create(),
          viewProjection(canvasResolution[0], canvasResolution[1]),
          frontModel(
            form!,
            time,
            canvasResolution[0],
            canvasResolution[1],
          ),
        ),
    },
    attributes: {
      aPosition: {
        size: 3,
        data: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
      },
      index: { size: 1, data: [0, 1, 2, 0, 2, 3] },
    },
    blending: "normal",
    depthTest: false,
    webglAttributes: {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
    },
  });

  // Keep the DOM geometry glued to the front face so input stays clickable.
  if (props.updateGeometry) {
    renderer.onAfterRender(({ uniforms }) => {
      updateElementMatrix(form!, uniforms.uFormMvpMatrix);
    });
  }
  renderer.onCanvasReady(() => renderer.render());

  form.addEventListener("input", repaint);
  form.addEventListener("click", repaint);
  form.addEventListener("submit", repaint);

  if (active.value) renderer.play();
}

onMounted(() => {
  const el = canvas.value;
  if (!el) return;

  observer = new ResizeObserver(() => (renderer ? null : init()));
  observer.observe(el);
  watch(
    active,
    (on) => {
      if (on) renderer?.play();
      else renderer?.pause();
    },
    { immediate: true },
  );
  init();
  document.fonts.ready.then(repaint);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  form?.removeEventListener("input", repaint);
  form?.removeEventListener("click", repaint);
  form?.removeEventListener("submit", repaint);
  renderer?.dispose();
});
</script>

<template>
  <div class="frame">
    <canvas ref="canvas" content="drawable" class="form-3d-ray">
      <div class="card">
        <FormCard drawable />
      </div>
    </canvas>
  </div>
</template>

<style scoped>
/* Resizable frame: the canvas fills it and the form is a slice of the canvas
   width, so dragging the grip changes the form width and the card follows.
   50% of 1300px gives the original 650px form, with room for the shadow. */
.frame {
  position: absolute;
  top: 50%;
  left: 50%;
  width: min(1100px, 88%);
  min-width: 520px;
  max-width: 1600px;
  height: 92%;
  overflow: hidden;
  resize: horizontal;
  translate: -50% -50%;
}

.form-3d-ray {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}

/* The card is the container FormCard queries. Capped so its aspect stays
   card-like: a full-width form makes the box wider than the camera frustum. */
.card {
  width: 60%;
  min-width: 340px;
  container-type: inline-size;
  container-name: form-card;
  --pad: 40px;
}

.card :deep(form) {
  width: 100%;
  margin: 0;
}
</style>
