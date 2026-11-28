<script setup lang="ts">
import { useSlideContext } from "@slidev/client";
import { onMounted, ref, watch } from "vue";
import { budgetData } from "../shared/chartData";

type DrawableContext = CanvasRenderingContext2D & {
  drawElementImage(element: Element, x: number, y: number, w?: number, h?: number): unknown;
};

// Numbers use Space Grotesk, labels Inter, ticks JetBrains Mono (deck tokens).
const data = budgetData;

const W = 1000;
const H = 700;

const { $nav, $page } = useSlideContext();
const canvasEl = ref<HTMLCanvasElement>();

function draw() {
  const canvas = canvasEl.value;
  if (!canvas) return;
  if (!("drawElementImage" in CanvasRenderingContext2D.prototype)) return;

  // The accessible table is the source of truth: each row carries its value
  // and its two cells (name, share) are the real HTML painted into the slices.
  const rows = Array.from(canvas.querySelectorAll<HTMLElement>("tr[data-value]"));
  if (!rows.length) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;

  const ctx = canvas.getContext("2d") as DrawableContext;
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

  // The caption is the title, painted as real HTML.
  const title = canvas.querySelector<HTMLElement>("caption");
  if (!title) return;
  ctx.drawElementImage(title, 64, 48, title.offsetWidth, title.offsetHeight);

  // Pie geometry
  const cx = W / 2;
  const cy = 370;
  const radius = 240;
  const total = rows.reduce((sum, row) => sum + Number(row.dataset.value), 0) || 1;

  let angle = -Math.PI / 2;
  const slices = rows.map((row) => {
    const share = Number(row.dataset.value) / total;
    const end = angle + share * Math.PI * 2;
    const slice = { row, angle, end, mid: (angle + end) / 2 };
    angle = end;
    return slice;
  });

  // Every slice first, then every label: a label drawn mid-loop would be
  // covered by the slices painted after it.
  for (const { row, angle: start, end } of slices) {
    ctx.fillStyle = row.dataset.fill || "#1d67d8";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, start, end);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  for (const { row, angle: start, end, mid } of slices) {
    // Name and amount are separate cells: draw them stacked.
    const name = row.querySelector<HTMLElement>("th");
    const value = row.querySelector<HTMLElement>("td");
    if (!name || !value) continue;

    // Cell boxes are stretched by the table layout: measure the text, not the
    // box, to know whether the label fits in its slice.
    const nameW = textWidth(name);
    const valueW = textWidth(value);
    const blockW = Math.max(nameW, valueW);
    const gap = 4;
    const blockH = name.offsetHeight + gap + value.offsetHeight;
    const chord = 2 * radius * Math.sin((end - start) / 2);
    const fits = blockW <= chord * 0.85;
    const dist = fits ? radius * 0.62 : radius + 26;
    const lx = cx + Math.cos(mid) * dist;
    const ly = cy + Math.sin(mid) * dist;

    // A narrow slice can't hold its label: move it outside with a leader.
    if (!fits) {
      ctx.strokeStyle = "#b7cbdf";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(mid) * (radius + 4), cy + Math.sin(mid) * (radius + 4));
      ctx.lineTo(lx, ly);
      ctx.stroke();
    }

    const top = ly - blockH / 2;
    // Explicit width/height: the default size ignores the ctx dpr scale and
    // comes out 2× too big on Retina. Text-align centers the text in the cell,
    // so centering the cell box centers the text.
    ctx.drawElementImage(name, lx - name.offsetWidth / 2, top, name.offsetWidth, name.offsetHeight);
    ctx.drawElementImage(value, lx - value.offsetWidth / 2, top + name.offsetHeight + gap, value.offsetWidth, value.offsetHeight);
  }
}

function textWidth(el: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect().width;
}

// The slide mounts hidden and fades in, and drawElementImage throws until the
// table has been painted: retry until both are true (same as FormCanvas).
function drawWhenVisible() {
  const canvas = canvasEl.value;
  if (!canvas || $nav.value.currentSlideNo !== $page.value) return;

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
  // The canvas is a bitmap: selection, focus ring or any UA-painted change
  // updates the element snapshot but not the canvas. Redraw on `paint`.
  canvasEl.value?.addEventListener("paint", () => {
    try {
      draw();
    } catch {
      // Snapshot not ready yet; the visibility retry will handle it.
    }
  });
});
watch(
  () => $nav.value.currentSlideNo === $page.value,
  (isCurrent) => isCurrent && drawWhenVisible(),
  { flush: "post" },
);
</script>

<template>
  <canvas ref="canvasEl" content="drawable" class="chart-canvas">
    <table class="chart-table">
      <caption drawable>Budget 2026</caption>
      <thead>
        <tr>
          <th scope="col">Poste</th>
          <th scope="col">Part</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="d in data"
          :key="d.label"
          :data-value="d.value"
          :data-fill="d.fill"
          :style="{ color: d.ink }"
        >
          <th scope="row" drawable>{{ d.label }}</th>
          <td drawable>{{ d.value }}%</td>
        </tr>
      </tbody>
    </table>
  </canvas>
</template>

<style scoped>
.chart-canvas {
  display: block;
  width: 100%;
  max-width: 1000px;
  height: auto;
  margin: 0 auto;
}

.chart-table {
  border-collapse: collapse;
  color: #fff;
  font-family: Inter, sans-serif;
  text-align: center;
}

.chart-table caption {
  width: 520px;
  color: #101b2d;
  font-size: 2.5rem;
  font-weight: 600;
  line-height: 1.1;
  text-align: left;
  white-space: nowrap;
}

.chart-table th,
.chart-table td {
  padding: 0;
  white-space: nowrap;
  line-height: 1.2;
}

.chart-table tbody th {
  font-size: 1.75rem;
  font-weight: 600;
}

.chart-table tbody td {
  font-family: "JetBrains Mono", monospace;
  font-size: 1.5rem;
  opacity: 0.85;
}
</style>
