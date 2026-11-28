<template>
  <canvas ref="canvas" class="canvas-frame canvas-hero" role="img" :aria-label="label" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";

// A real <canvas> drawing the same placeholder image the deck used to fake
// with a <div> + <svg>. Same 64×64 Lucide "image" icon, drawn at 210px.
withDefaults(defineProps<{ label?: string }>(), { label: "Une image" });

const canvas = ref<HTMLCanvasElement>();
let observer: ResizeObserver | undefined;

function draw() {
  const el = canvas.value;
  const ctx = el?.getContext("2d");
  const width = el?.clientWidth ?? 0;
  const height = el?.clientHeight ?? 0;
  if (!el || !ctx || !width || !height) return;

  const dpr = window.devicePixelRatio || 1;
  el.width = Math.round(width * dpr);
  el.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const icon = 210;
  ctx.translate((width - icon) / 2, (height - icon) / 2);
  ctx.scale(icon / 64, icon / 64);
  ctx.strokeStyle = getComputedStyle(el).color;
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.roundRect(8, 10, 48, 44, 3);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(23, 24, 5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(12, 47);
  ctx.lineTo(25, 33);
  ctx.lineTo(35, 43);
  ctx.lineTo(42, 36);
  ctx.lineTo(52, 47);
  ctx.stroke();
}

onMounted(() => {
  draw();
  observer = new ResizeObserver(draw);
  if (canvas.value) observer.observe(canvas.value);
});

onBeforeUnmount(() => observer?.disconnect());
</script>
