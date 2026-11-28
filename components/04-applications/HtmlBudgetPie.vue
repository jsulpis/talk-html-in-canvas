<script setup lang="ts">
import AccessibleChart from "./AccessibleChart.vue";
import CodePanel from "../shared/CodePanel.vue";
</script>

<template>
  <div class="chart-demo">
    <AccessibleChart />

    <CodePanel>
      <slot />
    </CodePanel>
  </div>
</template>

<style scoped>
.chart-demo {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 48px;
}

.chart-demo :deep(.code-panel) {
  --slidev-code-font-size: 1.4rem;
  overflow: hidden;
}
</style>
