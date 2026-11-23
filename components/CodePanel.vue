<template>
  <div class="code-panel click-fade">
    <slot />
  </div>
</template>

<style scoped>
.code-panel {
  --slidev-code-font-size: 1.75rem;
  --slidev-code-line-height: 1.5;
  --slidev-code-padding: 24px;
  --slidev-code-margin: 0;
  --slidev-code-radius: 0;
  --slidev-code-background: var(--surface);
}

.code-panel :deep(pre.slidev-code) {
  margin: 18px 0;
  padding: 24px;
  overflow: auto;
  font-size: 1.3125rem;
  line-height: 1.45;
  background: #ffffff;
  border: 1px solid var(--line);
}
</style>
