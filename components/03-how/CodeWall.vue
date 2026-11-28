<script setup lang="ts">
import { useSlideContext } from "@slidev/client";

import CodePanel from "../shared/CodePanel.vue";

const { $clicks } = useSlideContext();

const BLOCKS = [
  { label: "Canvas 2D", api: "2d", slot: "canvas-2d" },
  { label: "WebGL", api: "gl", slot: "webgl" },
  { label: "WebGPU", api: "gpu", slot: "webgpu" },
];

// One card at a time in the middle, the ones already seen dimmed in place.
function state(index: number) {
  if ($clicks.value === index) return "is-active";
  if ($clicks.value < index) return "is-waiting";
  if ($clicks.value < BLOCKS.length) return "is-back";
  return "";
}
</script>

<template>
  <div class="code-wall">
    <template v-for="(block, i) in BLOCKS" :key="block.api">
      <span class="wall-name" :class="{ 'is-hidden': $clicks < BLOCKS.length }">
        {{ block.label }}
      </span>

      <CodePanel :data-api="block.api" :class="state(i)">
        <slot :name="block.slot" />
      </CodePanel>
    </template>
  </div>
</template>

<style scoped>
.code-wall {
  display: grid;
  grid-auto-flow: column;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: auto auto;
  gap: 10px 40px;
  align-items: start;
  height: 1080px;
  margin: -120px -140px;
  padding: 48px 140px 120px;
}

.wall-name {
  font-family: "JetBrains Mono", monospace;
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.4;
  color: var(--text-secondary);
  transition: opacity calc(var(--motion-duration) * 0.4) linear;
}

.wall-name.is-hidden {
  opacity: 0;
}

.code-wall :deep(.code-panel) {
  --tx: 0px;
  --zoom: 1;
  --slidev-code-font-size: 10px;
  --slidev-code-line-height: 1.1;
  --slidev-code-padding: 8px 10px;
  --slidev-code-margin: 0;
  transition:
    translate var(--motion-duration) var(--motion-ease),
    scale var(--motion-duration) var(--motion-ease),
    box-shadow var(--motion-duration) var(--motion-ease),
    opacity calc(var(--motion-duration) * 0.6) linear;
}

.code-wall :deep(.code-panel pre.slidev-code) {
  margin: 0;
}

/* Column left edges: padding 140px, 520px columns, 40px gap. */
.code-wall :deep(.code-panel[data-api="2d"]) {
  --tx: calc(960px - 140px - 50%);
  --zoom: 3;
}

.code-wall :deep(.code-panel[data-api="gl"]) {
  --tx: calc(960px - 700px - 50%);
  --zoom: 1.75;
}

.code-wall :deep(.code-panel[data-api="gpu"]) {
  --tx: calc(960px - 1260px - 50%);
  --zoom: 1.2;
}

/* 451px = slide centre (540px) - panel top (89px). */
.code-wall :deep(.code-panel.is-waiting),
.code-wall :deep(.code-panel.is-active) {
  translate: var(--tx) calc(451px - 50%);
  scale: var(--zoom);
}

.code-wall :deep(.code-panel.is-waiting) {
  opacity: 0;
}

.code-wall :deep(.code-panel.is-active) {
  z-index: 3;
  opacity: 1;
  box-shadow: 0 24px 64px #101b2d1f;
  transition-delay: calc(var(--motion-duration) * 0.3);
}

.code-wall :deep(.code-panel.is-back) {
  opacity: 0.3;
}
</style>
