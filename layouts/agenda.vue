<script setup lang="ts">
import { ref } from "vue";
import { onSlideEnter } from "@slidev/client";

// One row of the list. Also drives the offset between slides.
const ROW = 80;
const SHIFT = 60;

const list = ref<HTMLElement>();

// Slides stay mounted, so animate on enter: the item that was active in the
// previous slide becomes a regular row, hence the upward slide.
onSlideEnter(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  list.value?.querySelectorAll<HTMLElement>(".agenda-item").forEach((item) => {
    const active = item.classList.contains("is-active");
    item.getAnimations().forEach((a) => a.cancel());
    item.animate(
      [
        {
          opacity: active ? 0 : 1,
          transform: active ? "none" : `translateY(${SHIFT}px)`,
        },
        { opacity: 1, transform: "none" },
      ],
      {
        duration: 900,
        // Previous items rise together; the new one appears meanwhile.
        delay: active ? 250 : 100,
        easing: "cubic-bezier(0.4, 0, 0.2, 1)",
        fill: "backwards",
      },
    );
  });
});
</script>

<template>
  <Slide class="agenda">
    <main
      ref="list"
      class="agenda-list"
      :style="{
        transform: `translateY(${(1 - Number($frontmatter.active)) * ROW}px)`,
      }"
    >
      <div
        v-for="(item, index) in $frontmatter.items.slice(
          0,
          $frontmatter.active,
        )"
        :key="item"
        class="agenda-item"
        :class="{
          'is-active': Number(index) + 1 === Number($frontmatter.active),
        }"
      >
        <span class="agenda-number">{{
          String(Number(index) + 1).padStart(2, "0")
        }}</span>
        <span class="agenda-label">{{ item }}</span>
      </div>
    </main>
    <SlideFooter label="@jsulpis" />
  </Slide>
</template>

<style scoped>
.agenda-list {
  position: absolute;
  z-index: 1;
  top: 438px;
  left: 140px;
  display: flex;
  flex-direction: column;
  width: 910px;
}

.agenda-item {
  display: flex;
  align-items: baseline;
  min-height: 80px;
  gap: 32px;
  padding: 16px 0;
}

.agenda-number {
  width: 90px;
  color: var(--text-faint);
  font-family: "Space Grotesk", sans-serif;
  font-size: 3rem;
  font-weight: 700;
  line-height: 1;
  text-align: right;
}

.agenda-label {
  color: var(--text-muted);
  font-size: 3.25rem;
  line-height: 1;
}

.agenda-item.is-active .agenda-number {
  font-size: 4rem;
  color: var(--text-muted);
}

.agenda-item.is-active .agenda-label {
  color: var(--text);
  font-size: 5rem;
  font-weight: 600;
}
</style>
