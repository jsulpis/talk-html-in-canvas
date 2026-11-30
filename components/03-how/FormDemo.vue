<script setup lang="ts">
import { useSlideContext } from "@slidev/client";

import CodePanel from "../shared/CodePanel.vue";
import FormCard from "../shared/FormCard.vue";

const { $clicks } = useSlideContext();
</script>

<template>
  <div class="form-demo" :class="{ 'is-split': $clicks >= 1 }">
    <div class="form-demo-card">
      <FormCard />
    </div>

    <CodePanel v-click><slot /></CodePanel>
  </div>
</template>

<style scoped>
.form-demo {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  width: calc(100% + 40px);
  margin-left: -40px;
}

/* The card covers the whole slide until the code shows up, then slides back
   into its column. */
.form-demo-card {
  display: flex;
  justify-content: center;
  position: relative;
  z-index: 2;
  translate: calc(50% + 28px) 0;
  transition: translate var(--motion-duration) var(--motion-ease);
}

.form-demo.is-split .form-demo-card {
  translate: 0 0;
}

:deep(.code-panel) {
  --slidev-code-font-size: 1.5rem;
}
</style>
