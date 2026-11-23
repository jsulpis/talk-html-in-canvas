<script setup lang="ts">
import { useSlideContext } from "@slidev/client";
import { onMounted, ref, watch } from "vue";

import FormCard from "./FormCard.vue";

type DrawableContext = CanvasRenderingContext2D & {
  drawElementImage(element: Element, x: number, y: number, w: number, h: number): void;
};

// paint={false}: markup only. attributes={false}: plain <canvas>, the card
// stays ordinary fallback content instead of a drawable subtree.
const props = withDefaults(defineProps<{ paint?: boolean; attributes?: boolean }>(), {
  paint: true,
  attributes: true,
});

const { $nav, $page } = useSlideContext();
const canvasEl = ref<HTMLCanvasElement>();

function draw() {
  const canvas = canvasEl.value;
  const card = canvas?.querySelector<HTMLElement>("form");
  if (!canvas || !card) return;
  if (!("drawElementImage" in CanvasRenderingContext2D.prototype)) return;

  // The card is 650px wide; the bitmap follows it, ×dpr to stay crisp.
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(card.offsetWidth * dpr);
  canvas.height = Math.round(card.offsetHeight * dpr);
  canvas.style.height = `${card.offsetHeight}px`;

  const ctx = canvas.getContext("2d") as DrawableContext;
  ctx.drawElementImage(card, 0, 0, canvas.width, canvas.height);
}

// The slide mounts hidden and fades in, and drawElementImage throws until the
// card has been painted: retry until both are true.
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

if (props.paint) {
  // The watcher fires before the canvas is mounted on a direct page load.
  onMounted(drawWhenVisible);
  watch(
    () => $nav.value.currentSlideNo === $page.value,
    (isCurrent) => isCurrent && drawWhenVisible(),
    { flush: "post" },
  );
}
</script>

<template>
  <canvas
    ref="canvasEl"
    :content="attributes ? 'drawable' : undefined"
    :class="{ 'is-unpainted': !paint }"
  >
    <FormCard :drawable="attributes ? '' : undefined" />
  </canvas>
</template>

<style scoped>
canvas {
  display: block;
  width: 650px;
  margin: 0 auto;
}

canvas.is-unpainted {
  outline: 3px dashed var(--line-strong);
}
</style>
