<script setup lang="ts">
import FormCard from "../shared/FormCard.vue";
</script>

<template>
  <div class="layout-demo">
    <FormCard />
  </div>
</template>

<style scoped>
/* Native CSS resize: the wrapper is the container, the card queries it. */
.layout-demo {
  width: min(720px, 100%);
  min-width: 500px;
  max-width: 1080px;
  overflow: hidden;
  resize: horizontal;
  container-type: inline-size;
  container-name: form-card;
  box-shadow: 0 30px 80px #1e355226;
}

/* The card fills the resizable container instead of its default 650px. */
.layout-demo :deep(form) {
  --pad: 40px;
  width: 100%;
  margin: 0;
}
</style>
