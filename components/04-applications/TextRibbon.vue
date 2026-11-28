<script setup lang="ts">
import { useSlideContext } from "@slidev/client";
import { onBeforeUnmount, onMounted, ref, watch } from "vue";

type DrawableContext = CanvasRenderingContext2D & {
  drawElementImage(
    element: Element,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void;
};

const W = 1640;
const H = 720;
const COPIES = 18; // one word per step along the ribbon
const DEPTH = 2600; // virtual depth of the last copy
const FOCAL = 800; // smaller = stronger perspective

const { $nav, $page } = useSlideContext();
const canvasEl = ref<HTMLCanvasElement>();
const sourceEl = ref<HTMLElement>();

let atlas: HTMLCanvasElement | null = null;
let textureSize = { w: 0, h: 0 };
let pointer = { x: 0, y: 0 }; // -1..1, eased toward target
let target = { x: 0, y: 0 };
let frame = 0;

// drawElementImage only paints into a canvas[content=drawable]: snapshot a
// drawable element there, then copy the pixels into a plain offscreen canvas.
function snapshot(element: HTMLElement, dpr: number) {
  const canvas = canvasEl.value;
  if (!canvas) return null;

  const w = element.offsetWidth;
  const h = element.offsetHeight;
  if (!w || !h) return null;

  const out = document.createElement("canvas");
  out.width = Math.round(w * dpr);
  out.height = Math.round(h * dpr);

  // Snapshot at the visible word's position: drawElementImage also registers
  // the hit-test geometry there, which keeps the word selectable even though
  // the pixels we display afterwards come from this offscreen texture.
  const x = Math.round((W / 2 - w / 2) * dpr);
  const y = Math.round((H / 2 - 35 - h / 2) * dpr);

  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  (ctx as DrawableContext).drawElementImage(element, x, y, out.width, out.height);
  out
    .getContext("2d")!
    .drawImage(canvas, x, y, out.width, out.height, 0, 0, out.width, out.height);
  ctx.restore();
  return out;
}

function rasterize() {
  const source = sourceEl.value;
  if (!canvasEl.value || !source) return null;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const tex = snapshot(source, dpr);
  if (!tex) return null;

  textureSize = { w: source.offsetWidth, h: source.offsetHeight };

  // One atlas: the stroked texture, hue-rotated once per depth step. The
  // near-black outline has almost no hue, so it survives the rotation while
  // the fill travels through the rainbow.
  const tileW = tex.width;
  const tileH = tex.height;
  const sheet = document.createElement("canvas");
  sheet.width = tileW;
  sheet.height = tileH * (COPIES - 1);
  const sheetCtx = sheet.getContext("2d")!;

  for (let i = 1; i < COPIES; i++) {
    const t = i / (COPIES - 1);
    sheetCtx.save();
    sheetCtx.filter = `hue-rotate(${-216 * t}deg) saturate(1.7) brightness(1.2)`;
    sheetCtx.drawImage(tex, 0, (i - 1) * tileH);
    sheetCtx.restore();
  }

  atlas = sheet;
  return atlas;
}

function draw() {
  const canvas = canvasEl.value;
  if (!canvas || !sourceEl.value) return;
  if (!("drawElementImage" in CanvasRenderingContext2D.prototype)) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    atlas = null;
  }

  const ctx = canvas.getContext("2d")!;
  const sheet = atlas ?? rasterize();
  if (!sheet) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // -35 puts the word at the centre of the 1920×1080 slide, not the canvas.
  const cx = W / 2 + pointer.x * 24;
  const cy = H / 2 - 35 + pointer.y * 20;
  const px = pointer.x;
  const py = pointer.y;
  const mag = Math.min(1, Math.hypot(px, py));

  // Back to front, without the leading word: it is painted after the copies.
  const copies: {
    i: number;
    ox: number;
    oy: number;
    s: number;
    t: number;
    roll: number;
  }[] = [];
  let maxFit = 1;

  for (let i = COPIES - 1; i >= 1; i--) {
    const t = i / (COPIES - 1);
    // Perspective kicks in only once the ribbon moves: at rest every copy has
    // the same size, so the stack collapses into a single clean word.
    const persp = FOCAL / (FOCAL + t * DEPTH);
    const s = 1 - (1 - persp) * mag;
    // The farther the copy, the more it is pulled toward the pointer, with a
    // gentle sideways bow in the middle: the original fan, just a bit curvier.
    const bend = Math.pow(t, 1.3) + 0.08 * Math.sin(t * Math.PI * 1.3);
    const curl = Math.sin(t * Math.PI) * 0.1;
    const ox = (px * bend - py * curl) * 1700 * s;
    const oy = (py * bend + px * curl) * 1200 * s;
    maxFit = Math.max(maxFit, Math.hypot(ox / 500, oy / 230));
    const roll =
      (-px * 0.2 + py * 0.14) * t + Math.sin(t * Math.PI) * 0.05 * mag;
    copies.push({ i, ox, oy, s, t, roll });
  }

  // Shrink the whole ribbon uniformly when it would leave the canvas, so it
  // keeps its curve instead of piling up against an invisible wall.
  const squash = maxFit > 1 ? 1 / maxFit : 1;

  const tileH = sheet.height / (COPIES - 1);
  for (const copy of copies) {
    ctx.save();
    ctx.globalAlpha = 0.9 * (1 - copy.t * 0.8);
    ctx.translate(cx + copy.ox * squash, cy + copy.oy * squash);
    ctx.rotate(copy.roll);
    ctx.scale(copy.s, copy.s);
    ctx.drawImage(
      sheet,
      0,
      (copy.i - 1) * tileH,
      sheet.width,
      tileH,
      -textureSize.w / 2,
      -textureSize.h / 2,
      textureSize.w,
      textureSize.h,
    );
    ctx.restore();
  }

  // Leading word drawn from the live element: drawElementImage registers its
  // hit-test geometry here, so it stays selectable like real text.
  if (sourceEl.value) {
    (ctx as DrawableContext).drawElementImage(
      sourceEl.value,
      cx - textureSize.w / 2,
      cy - textureSize.h / 2,
      textureSize.w,
      textureSize.h,
    );
  }
}

function tick() {
  frame = 0;
  pointer.x += (target.x - pointer.x) * 0.1;
  pointer.y += (target.y - pointer.y) * 0.1;
  draw();
  if (
    Math.abs(target.x - pointer.x) > 0.001 ||
    Math.abs(target.y - pointer.y) > 0.001
  ) {
    frame = requestAnimationFrame(tick);
  }
}

function requestDraw() {
  if (!frame) frame = requestAnimationFrame(tick);
}

function onPointerMove(event: PointerEvent) {
  const canvas = canvasEl.value;
  if (!canvas || $nav.value.currentSlideNo !== $page.value) return;
  if (!atlas) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const rect = canvas.getBoundingClientRect();
  target.x = Math.max(
    -1,
    Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1),
  );
  target.y = Math.max(
    -1,
    Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1),
  );
  requestDraw();
}

function onPointerLeave() {
  target = { x: 0, y: 0 };
  requestDraw();
}

// The slide mounts hidden and fades in: retry until the drawable source has
// been painted (same dance as CorridorText / MagnifierText).
function drawWhenVisible() {
  const canvas = canvasEl.value;
  if (!canvas || $nav.value.currentSlideNo !== $page.value) return;

  atlas = null;
  document.fonts.ready.then(() => {
    try {
      draw();
    } catch {
      requestAnimationFrame(drawWhenVisible);
    }
  });
}

onMounted(() => {
  drawWhenVisible();
  canvasEl.value?.addEventListener("pointermove", onPointerMove);
  canvasEl.value?.addEventListener("pointerleave", onPointerLeave);
  // Selection, focus, caret...: rebuild the atlas so those overlays show.
  canvasEl.value?.addEventListener("paint", () => {
    atlas = null;
    requestDraw();
  });
});

onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
});

watch(
  () => $nav.value.currentSlideNo === $page.value,
  (isCurrent) => {
    if (!isCurrent) return;
    pointer = { x: 0, y: 0 };
    target = { x: 0, y: 0 };
    drawWhenVisible();
  },
  { flush: "post" },
);
</script>

<template>
  <canvas
    ref="canvasEl"
    content="drawable"
    class="ribbon-canvas"
    aria-label="Le mot « awesome » répété en profondeur, ses copies formant un ruban qui suit la souris"
  >
    <div ref="sourceEl" drawable class="ribbon-source">awesome</div>
  </canvas>
</template>

<style scoped>
.ribbon-canvas {
  display: block;
  width: 100%;
  max-width: 1640px;
  height: auto;
  margin: 0 auto;
}

.ribbon-source {
  width: fit-content;
  /* Room for the outer half of the text stroke. */
  padding: 0 10px;
  color: var(--accent-bright);
  font-family: "Space Grotesk", Inter, sans-serif;
  font-size: 200px;
  font-weight: 700;
  letter-spacing: -0.05em;
  line-height: 1;
  white-space: nowrap;
  -webkit-text-stroke: 8px #101b2d;
  paint-order: stroke fill;
}
</style>
