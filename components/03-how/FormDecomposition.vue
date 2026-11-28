<script setup lang="ts">
import ModelTurntable from "../shared/ModelTurntable.vue";
import FormCard from "../shared/FormCard.vue";

defineProps<{ src: string }>();
</script>

<template>
  <div class="decomposition">
    <figure>
      <div class="panel">
        <FormCard />
      </div>
      <figcaption>Couleur</figcaption>
    </figure>
    <lucide-plus class="operator"/>
    <figure>
      <div class="panel panel--model">
        <ModelTurntable :src="src" mode="matcap" />
      </div>
      <figcaption>Géométrie</figcaption>
    </figure>
    <span class="operator" aria-hidden="true">?</span>
  </div>
</template>

<style scoped>
.decomposition {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 56px;
}

.operator {
  margin-left: 70px;
  color: var(--text-faint);
  font-size: 6rem;
  line-height: 1;
  user-select: none;
}
span.operator {
  font-size: 8rem;
}

figure {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  margin: 0;
}

.panel {
  width: 650px;
  height: 500px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.panel--model {
  width: 500px;
}

.panel :deep(canvas) {
  width: 100%;
  height: 100%;
  aspect-ratio: auto;
}

figcaption {
  color: var(--text-body);
  font-size: 3rem;
  margin-top: 1rem;
  line-height: 1;
}
</style>
