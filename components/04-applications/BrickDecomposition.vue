<script setup lang="ts">
import BrickCard from "./BrickCard.vue";
import BrickWall from "./BrickWall.vue";

withDefaults(defineProps<{ name: string; res?: string }>(), { res: "1k" });

const CARD_W = 1280;
const CARD_H = 1024;
const CARD_SCALE = 450 / CARD_W;
</script>

<template>
  <div class="decomposition">
    <figure>
      <div class="panel panel--card">
        <div class="card-scale"><BrickCard /></div>
      </div>
      <figcaption>Couleur</figcaption>
    </figure>
    <span class="arrow" aria-hidden="true"><lucide-arrow-big-right /></span>
    <figure>
      <div class="panel panel--preview">
        <BrickWall :name="name" :res="res" face-on />
      </div>
    </figure>
  </div>
</template>

<style scoped>
.decomposition {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 48px;
  margin-left: 70px;
}

.arrow {
  display: flex;
  align-items: center;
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

/* The HTML text is white, so give the original a dark backing to read it. */
.panel--card {
  width: 450px;
  height: v-bind("`${(450 * CARD_H) / CARD_W}px`");
  overflow: hidden;
  background: var(--text);
  box-shadow: 0 0 0 1px var(--grid);
}

.card-scale {
  width: v-bind("`${CARD_W}px`");
  height: v-bind("`${CARD_H}px`");
  transform: scale(v-bind("CARD_SCALE"));
  transform-origin: top left;
}

/* Face-on like the stone slide: the panel takes the plane's 5/4 ratio. */
.panel--preview {
  position: relative;
  width: 800px;
  height: 640px;
}

.panel--preview :deep(.brick-canvas) {
  position: static;
  width: 100%;
  height: 100%;
}

figcaption {
  color: var(--text-body);
  font-size: 3rem;
  margin-top: 1rem;
  line-height: 1;
}
</style>
