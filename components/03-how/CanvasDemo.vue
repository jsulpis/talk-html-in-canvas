<script setup lang="ts">
import CodePanel from "../shared/CodePanel.vue";
import FormCanvas from "./FormCanvas.vue";

withDefaults(
  defineProps<{
    attributes?: boolean;
    paint?: boolean;
    listen?: boolean;
    count?: boolean;
  }>(),
  {
    attributes: true,
    paint: true,
    listen: false,
    count: false,
  },
);
</script>

<template>
  <div class="canvas-demo">
    <FormCanvas
      :attributes="attributes"
      :paint="paint"
      :listen="listen"
      :count="count"
    />

    <CodePanel><slot /></CodePanel>
  </div>
</template>

<style scoped>
.canvas-demo {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  width: calc(100% + 80px);
  margin-left: -80px;
}

:deep(.code-panel) {
  --slidev-code-font-size: 1.5rem;
}
</style>
