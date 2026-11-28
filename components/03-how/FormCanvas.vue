<script setup lang="ts">
import { useSlideContext } from "@slidev/client";
import { onBeforeUnmount, onMounted, ref, watch } from "vue";

import FormCard from "../shared/FormCard.vue";

type DrawableContext = CanvasRenderingContext2D & {
  drawElementImage(element: Element, x: number, y: number, w: number, h: number): void;
};

// paint={false}: markup only. attributes={false}: plain <canvas>, the card
// stays ordinary fallback content instead of a drawable subtree.
// listen={true}: redraw on every "paint" event (focus, typing, resize...).
// count={true}: show how many paint events came in, revealed on the first click.
const props = withDefaults(
  defineProps<{
    paint?: boolean;
    attributes?: boolean;
    listen?: boolean;
    count?: boolean;
  }>(),
  { paint: true, attributes: true, listen: false, count: false },
);

const { $clicks, $nav, $page } = useSlideContext();
const canvasEl = ref<HTMLCanvasElement>();
const paints = ref(0);

function onPaint() {
  paints.value++;
  draw();
}

// The counter is hidden until the first click: start counting from there.
watch(
  () => props.count && $clicks.value >= 1,
  (shown) => shown && (paints.value = 0),
);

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
  onMounted(() => {
    if (props.listen) canvasEl.value?.addEventListener("paint", onPaint);
    drawWhenVisible();
  });
  if (props.listen) {
    onBeforeUnmount(() => canvasEl.value?.removeEventListener("paint", onPaint));
  }
  watch(
    () => $nav.value.currentSlideNo === $page.value,
    (isCurrent) => isCurrent && drawWhenVisible(),
    { flush: "post" },
  );
}
</script>

<template>
  <div class="form-canvas">
    <canvas
      ref="canvasEl"
      :content="attributes ? 'drawable' : undefined"
      :class="{ 'is-unpainted': !paint }"
    >
      <FormCard :drawable="attributes ? '' : undefined" />
    </canvas>

    <output v-if="count" v-click class="paint-count">
      paint: <strong>{{ paints }}</strong>
    </output>
  </div>
</template>

<style scoped>
.form-canvas {
  position: relative;
  width: 650px;
  margin: 0 auto;
}

canvas {
  display: block;
  width: 100%;
}

.paint-count {
  position: absolute;
  right: 0;
  top: calc(100% + 8px);
  display: flex;
  align-items: baseline;
  gap: 10px;
  color: var(--text-secondary);
  font-family: "JetBrains Mono", monospace;
  font-size: 2.5rem;
}

.paint-count strong {
  color: var(--text);
  font-size: 3rem;
}

canvas.is-unpainted {
  outline: 3px dashed var(--line-strong);
}
</style>
