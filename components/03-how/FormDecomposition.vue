<script setup lang="ts">
import ModelTurntable from "../shared/ModelTurntable.vue";
import FormCard from "../shared/FormCard.vue";

// The matcap shot is static, so the panel shows a screenshot instead of running
// a 3D scene. Flip this to true to get the live turntable back.
const live = false;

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
        <ModelTurntable v-if="live" :src="src" mode="matcap" />
        <img
          v-else
          src="/duck-matcap.png"
          alt="Canard 3D gris, rendu matcap"
        />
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

.panel--model img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  /* Same ground shadow as the live canvas (ModelTurntable's .is-ready). */
  background: radial-gradient(
      ellipse at center,
      rgb(0 0 0 / 1) 0%,
      rgb(0 0 0 / 0.2) 30%,
      rgb(0 0 0 / 0.05) 50%,
      transparent 70%
    )
    49% 97% / 62% 14% no-repeat;
}

figcaption {
  color: var(--text-body);
  font-size: 3rem;
  margin-top: 1rem;
  line-height: 1;
}
</style>
