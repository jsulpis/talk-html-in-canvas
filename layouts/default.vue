<script setup lang="ts">
defineProps<{
  frontmatter: Record<string, any>;
}>();
</script>

<template>
  <Slide class="default">
    <main class="default-content">
      <slot />
    </main>
    <h1 v-if="frontmatter.title" class="default-title">{{ frontmatter.title }}</h1>
    <SlideFooter label="@jsulpis" />
  </Slide>
</template>

<style scoped>
.default-content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 100%;
  padding: 120px 140px 150px;
  color: var(--text-body);
  font-size: 2rem;
  line-height: 1.4;
}

.default-title {
  position: absolute;
  z-index: 2;
  top: 68px;
  left: 106px;
  margin: 0;
  color: var(--text);
  font-size: 3.6rem;
  font-weight: 600;
  line-height: 1.1;
}
</style>
