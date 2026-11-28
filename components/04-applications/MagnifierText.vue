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
const H = 740;
const TEXT = { x: 0, y: 20 };
const LENS = { cx: 1235, cy: 350, r: 235, zoom: 4 };
const HANDLE_LEN = 150;

const { $nav, $page } = useSlideContext();
const canvasEl = ref<HTMLCanvasElement>();
const sourceEl = ref<HTMLElement>();

let texture: HTMLCanvasElement | null = null;
let textureSize = { w: 0, h: 0 };
let pointer = { x: 0, y: 0 };
let hovering = false;
let frame = 0;

// drawElementImage only paints into a canvas[content=drawable]: snapshot there
// at the final position (Canvas 2D registers the hit-test geometry with the
// draw call), then copy the region into a plain offscreen canvas to sample it
// a second time under the lens.
function rasterize(dpr: number) {
  const canvas = canvasEl.value;
  const source = sourceEl.value;
  if (!canvas || !source) return null;

  const w = source.offsetWidth;
  const h = source.offsetHeight;
  const snapshot = document.createElement("canvas");
  snapshot.width = Math.round(w * dpr);
  snapshot.height = Math.round(h * dpr);

  const x = Math.round(TEXT.x * dpr);
  const y = Math.round(TEXT.y * dpr);
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  (ctx as DrawableContext).drawElementImage(
    source,
    x,
    y,
    snapshot.width,
    snapshot.height,
  );
  snapshot
    .getContext("2d")!
    .drawImage(
      canvas,
      x,
      y,
      snapshot.width,
      snapshot.height,
      0,
      0,
      snapshot.width,
      snapshot.height,
    );
  ctx.restore();

  texture = snapshot;
  textureSize = { w, h };
  return snapshot;
}

function drawLens(ctx: CanvasRenderingContext2D, tex: HTMLCanvasElement) {
  const { cx, cy, r, zoom } = LENS;
  const dpr = tex.width / textureSize.w;

  // The bit of texture under the pointer, in texture pixels, clamped so the
  // far edges still fill the glass.
  const view = (2 * r) / zoom;
  const sx = Math.min(Math.max(pointer.x - view / 2, 0), textureSize.w - view);
  const sy = Math.min(Math.max(pointer.y - view / 2, 0), textureSize.h - view);

  // Handle first, the rim covers the joint.
  const angle = Math.PI / 4;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = 34;
  ctx.strokeStyle = "#1d67d8";
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
  ctx.lineTo(
    cx + Math.cos(angle) * (r + HANDLE_LEN),
    cy + Math.sin(angle) * (r + HANDLE_LEN),
  );
  ctx.stroke();
  ctx.restore();

  // Glass: white backdrop with a soft drop shadow.
  ctx.save();
  ctx.shadowColor = "rgba(16, 27, 45, 0.2)";
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 22;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  // Same texture, stretched over the whole lens.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (hovering) {
    ctx.drawImage(
      tex,
      sx * dpr,
      sy * dpr,
      view * dpr,
      view * dpr,
      cx - r,
      cy - r,
      2 * r,
      2 * r,
    );
  }

  // Glare + inner ring, so the glass reads as glass.
  const glare = ctx.createLinearGradient(cx - r, cy - r, cx + r * 0.3, cy + r);
  glare.addColorStop(0, "rgba(255, 255, 255, 0.55)");
  glare.addColorStop(0.45, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = glare;
  ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
  ctx.beginPath();
  ctx.arc(cx, cy, r - 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Rim.
  const rim = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rim.addColorStop(0, "#60b9fa");
  rim.addColorStop(0.55, "#2578eb");
  rim.addColorStop(1, "#1d67d8");
  ctx.lineWidth = 16;
  ctx.strokeStyle = rim;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 8, 0, Math.PI * 2);
  ctx.stroke();
}

function draw() {
  const canvas = canvasEl.value;
  if (!canvas || !sourceEl.value) return;
  if (!("drawElementImage" in CanvasRenderingContext2D.prototype)) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
    canvas.width = W * dpr;
    canvas.height = H * dpr;
  }

  const ctx = canvas.getContext("2d")!;
  const tex = texture ?? rasterize(dpr);
  if (!tex) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // First rendering: the texture at 1:1 on the left.
  ctx.drawImage(tex, TEXT.x, TEXT.y, textureSize.w, textureSize.h);

  // The marker and the lens content only appear under the pointer.
  if (hovering) {
    const radius = LENS.r / LENS.zoom;
    ctx.save();
    ctx.strokeStyle = "rgba(37, 120, 235, 0.7)";
    ctx.lineWidth = 10;
    ctx.setLineDash([20, 10]);
    ctx.beginPath();
    ctx.arc(TEXT.x + pointer.x, TEXT.y + pointer.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Second rendering: the same texture, zoomed under the lens.
  drawLens(ctx, tex);
}

function requestDraw() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    try {
      draw();
    } catch {
      // Snapshot not ready yet; the visibility retry will handle it.
    }
  });
}

function onPointerMove(event: PointerEvent) {
  const canvas = canvasEl.value;
  if (!canvas || !texture || $nav.value.currentSlideNo !== $page.value) return;

  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * W - TEXT.x;
  const y = ((event.clientY - rect.top) / rect.height) * H - TEXT.y;
  const inside = x >= 0 && y >= 0 && x <= textureSize.w && y <= textureSize.h;

  if (!inside) {
    if (hovering) {
      hovering = false;
      requestDraw();
    }
    return;
  }

  hovering = true;
  pointer = { x, y };
  requestDraw();
}

// The slide mounts hidden and fades in: retry until the drawable source has
// been painted (same dance as CorridorText).
function drawWhenVisible() {
  const canvas = canvasEl.value;
  if (!canvas || $nav.value.currentSlideNo !== $page.value) return;

  texture = null;
  hovering = false;
  document.fonts.ready.then(() => {
    const source = sourceEl.value;
    if (source && !textureSize.w) {
      pointer = { x: source.offsetWidth / 2, y: source.offsetHeight * 0.4 };
    }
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
  canvasEl.value?.addEventListener("pointerleave", () => {
    if (!hovering) return;
    hovering = false;
    requestDraw();
  });
  // Selection, focus, caret...: rebuild the texture so those overlays show.
  canvasEl.value?.addEventListener("paint", () => {
    texture = null;
    requestDraw();
  });
});

onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
});

watch(
  () => $nav.value.currentSlideNo === $page.value,
  (isCurrent) => isCurrent && drawWhenVisible(),
  { flush: "post" },
);
</script>

<template>
  <canvas
    ref="canvasEl"
    content="drawable"
    class="magnifier-canvas"
    aria-label="Un paragraphe affiché à taille normale, à gauche, et repris dans une loupe à droite"
  >
    <div ref="sourceEl" drawable class="magnifier-source">
      <p>
        Une seule source, deux rendus. À gauche, le paragraphe est composé une
        première fois à sa taille naturelle : le navigateur met le texte en
        page, choisit les césures, empile les lignes, puis rasterise le tout en
        une seule image. À droite, exactement la même image est rééchantillonnée
        avec un facteur d'agrandissement. Rien n'est recalculé : ni la mise en
        page, ni les polices, ni la sélection, ni l'arbre d'accessibilité. La
        loupe se contente de relire les pixels déjà produits : elle découpe un
        petit carré dans la texture, l'étire sur le verre et laisse le reste
        intact. Le résultat reste net, parce que la texture a été capturée à la
        densité de l'écran, pas à un format figé. Déplacez la souris sur le
        texte : c'est la même matière, à deux échelles.
      </p>
    </div>
  </canvas>
</template>

<style scoped>
.magnifier-canvas {
  display: block;
  width: 100%;
  height: auto;
  margin: 0 auto;
  cursor: text;
}

.magnifier-source {
  width: 790px;
  color: var(--text-body);
  font-family: Inter, sans-serif;
  font-size: 28px;
  font-weight: 400;
  line-height: 1.6;
  text-align: left;
  text-wrap: pretty;
}

.magnifier-source p {
  margin: 0;
}
</style>
