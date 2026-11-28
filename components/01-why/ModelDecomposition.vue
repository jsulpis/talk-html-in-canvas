<script setup lang="ts">
import ModelTurntable from "../shared/ModelTurntable.vue";
import { resolveAssetUrl } from "@slidev/client";

// The matcap shot is static, so the panel shows a screenshot instead of running
// a 3D scene. Flip this to true to get the live turntable back.
const live = false;

defineProps<{ src: string; albedo: string }>();
</script>

<template>
  <div class="decomposition">
    <figure>
      <div class="panel">
        <img :src="resolveAssetUrl(albedo)" alt="Carte d'albedo du modèle dépliée en UV" />
      </div>
      <figcaption>Couleur</figcaption>
    </figure>
    <lucide-plus class="plus"/>
    <figure>
      <div class="panel panel--geometry">
        <ModelTurntable v-if="live" :src="src" mode="matcap" />
        <img
          v-else
          src="/duck-matcap.png"
          alt="Canard 3D gris, rendu matcap"
        />
      </div>
      <figcaption>Géométrie</figcaption>
    </figure>
  </div>
</template>

<style scoped>
.decomposition {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 56px;
}

.plus {
  margin-left: 70px;
  color: var(--text-faint);
  font-size: 6rem;
  line-height: 1;
  user-select: none;
}

figure {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  margin: 0;
}

.panel {
  width: 500px;
  height: 500px;
}

.panel img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.panel :deep(canvas) {
  width: 100%;
  height: 100%;
  aspect-ratio: auto;
}

/* Same ground shadow as the live canvas (ModelTurntable's .is-ready). */
.panel--geometry {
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

figcaption span {
  color: var(--text-faint);
}
</style>
