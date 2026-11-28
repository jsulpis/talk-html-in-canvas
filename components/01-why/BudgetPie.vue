<script setup lang="ts">
import { useSlideContext } from "@slidev/client";
import { onMounted, ref, watch } from "vue";
import { budgetData as data } from "../shared/chartData";

// Same chart as AccessibleChart, drawn with the plain Canvas 2D API: the
// accessibility comes from the visually hidden table next to the canvas.
const W = 1000;
const H = 700;
const CX = W / 2;
const CY = 370;
const R = 240;

const { $nav, $page } = useSlideContext();
const canvasEl = ref<HTMLCanvasElement>();

function draw() {
  const canvas = canvasEl.value;
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, W, H);

  // Surface
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#b7cbdf";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(1, 1, W - 2, H - 2);
  ctx.fill();
  ctx.stroke();

  // Title
  ctx.fillStyle = "#101b2d";
  ctx.font = "600 40px Inter, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Budget 2026", 64, 82);

  // Pie
  const total = data.reduce((sum, d) => sum + d.value, 0) || 1;
  let angle = -Math.PI / 2;
  for (const d of data) {
    const end = angle + (d.value / total) * Math.PI * 2;

    ctx.fillStyle = d.fill;
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.arc(CX, CY, R, angle, end);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Labels, centered in the slice
    const mid = (angle + end) / 2;
    const lx = CX + Math.cos(mid) * R * 0.62;
    const ly = CY + Math.sin(mid) * R * 0.62;

    ctx.fillStyle = d.ink;
    ctx.textAlign = "center";
    ctx.font = "600 28px Inter, sans-serif";
    ctx.fillText(d.label, lx, ly - 7);

    ctx.globalAlpha = 0.85;
    ctx.font = "400 24px 'JetBrains Mono', monospace";
    ctx.fillText(`${d.value}%`, lx, ly + 29);
    ctx.globalAlpha = 1;

    angle = end;
  }
}

function drawWhenVisible() {
  if ($nav.value.currentSlideNo !== $page.value) return;
  document.fonts.ready.then(draw);
}

onMounted(drawWhenVisible);
watch(
  () => $nav.value.currentSlideNo === $page.value,
  (isCurrent) => isCurrent && drawWhenVisible(),
  { flush: "post" },
);
</script>

<template>
  <div class="canvas-pie">
    <canvas ref="canvasEl" aria-hidden="true" class="pie-canvas" />
    <table class="sr-only">
      <caption>Budget 2026</caption>
      <thead>
        <tr>
          <th scope="col">Poste</th>
          <th scope="col">Part</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="d in data" :key="d.label">
          <th scope="row">{{ d.label }}</th>
          <td>{{ d.value }}%</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.pie-canvas {
  display: block;
  width: 100%;
  max-width: 1000px;
  height: auto;
  margin: 0 auto;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
