<script setup lang="ts">
import { useSlideContext } from "@slidev/client";
import { onBeforeUnmount, onMounted, ref, watch } from "vue";

// The card is laid out inside the <canvas> (html-in-canvas) and painted into
// it. It stays a real, interactive DOM subtree: hit testing and a11y come free.
type DrawableCanvas = HTMLCanvasElement & { requestPaint?: () => void };
type DrawableContext = CanvasRenderingContext2D & {
  drawElementImage(
    element: Element,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void;
};

const canvasEl = ref<DrawableCanvas>();
const { $nav, $page } = useSlideContext();
let stopWatch: (() => void) | undefined;

// paint={false}: the markup is there but nothing is painted yet.
// attributes={false}: plain <canvas>, its children stay ordinary fallback
// content instead of being laid out as a drawable subtree.
// listen={false}: one single draw, no "paint" listener: later DOM changes
// (focus, typing) are never repainted.
const props = withDefaults(
  defineProps<{ paint?: boolean; attributes?: boolean; listen?: boolean }>(),
  { paint: true, attributes: true, listen: true },
);

function draw() {
  const canvas = canvasEl.value;
  const card = canvas?.querySelector<HTMLElement>("form");
  if (!canvas || !card) return;
  if (!("drawElementImage" in CanvasRenderingContext2D.prototype)) return;

  const dpr = window.devicePixelRatio || 1;
  // The CSS width is fixed at 650px; the bitmap follows the card, ×dpr to
  // stay crisp on retina displays.
  canvas.width = Math.round(card.offsetWidth * dpr);
  canvas.height = Math.round(card.offsetHeight * dpr);
  canvas.style.height = `${card.offsetHeight}px`;

  const ctx = canvas.getContext("2d") as DrawableContext;
  ctx.drawElementImage(card, 0, 0, canvas.width, canvas.height);
}

// Listen as early as possible, and ask for a first paint: the listener is
// attached after the browser's initial layout, so that first paint is lost.
onMounted(() => {
  if (!props.paint) return;
  const canvas = canvasEl.value;
  if (!canvas) return;
  if (props.listen) {
    canvas.addEventListener("paint", draw);
    canvas.requestPaint?.();
    return;
  }
  // Single draw: the slide may be mounted while hidden, and it fades in on
  // arrival — drawing mid-fade captures a transparent element. Wait for the
  // transition to settle, then draw once, once the webfonts are in.
  stopWatch = watch(
    () => $nav.value.currentSlideNo === $page.value,
    (isCurrent) => {
      if (isCurrent) drawWhenVisible();
    },
    { immediate: true, flush: "post" },
  );
});

function drawWhenVisible() {
  const canvas = canvasEl.value;
  if (!canvas) return;
  document.fonts.ready.then(() => {
    try {
      draw();
    } catch {
      // drawElementImage throws until the element has been painted once.
      requestAnimationFrame(drawWhenVisible);
    }
  });
}

onBeforeUnmount(() => {
  stopWatch?.();
  canvasEl.value?.removeEventListener("paint", draw);
});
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

/* Before the paint code: the box is there, but empty. */
canvas.is-unpainted {
  outline: 3px dashed var(--line-strong);
}
</style>
