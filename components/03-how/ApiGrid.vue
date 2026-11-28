<script setup lang="ts">
import { useSlideContext } from "@slidev/client";

import CodePanel from "../shared/CodePanel.vue";

const { $clicks } = useSlideContext();

const APIS = [
  { label: "Canvas 2D", slot: "canvas-2d" },
  { label: "WebGL", slot: "webgl" },
  { label: "WebGPU", slot: "webgpu" },
];
</script>

<template>
  <div class="api-grid">
    <span></span>

    <CodePanel class="api-setup"><slot name="premise" /></CodePanel>

    <template v-for="(api, i) in APIS" :key="api.slot">
      <span class="api-name" :class="{ 'is-shown': $clicks > i }">{{ api.label }}</span>

      <CodePanel :class="{ 'is-shown': $clicks > i }">
        <slot :name="api.slot" />
      </CodePanel>
    </template>
  </div>
</template>

<style scoped>
.api-grid {
  display: grid;
  grid-template-columns: 210px minmax(0, 1fr);
  align-items: center;
  gap: 16px 32px;
}

.api-name {
  font-family: "JetBrains Mono", monospace;
  font-size: 2rem;
  font-weight: 700;
  color: var(--text-muted);
}

:deep(.code-panel pre.slidev-code) {
  margin: 0;
  padding: 18px 24px;
}

.api-grid :deep(.code-panel:not(.api-setup)),
.api-grid .api-name {
  opacity: 0;
  transition: opacity calc(var(--motion-duration) * 0.4) linear;
}

.api-grid :deep(.code-panel.is-shown),
.api-grid .api-name.is-shown {
  opacity: 1;
}
</style>
