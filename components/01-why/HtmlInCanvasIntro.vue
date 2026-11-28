<script setup lang="ts">
import { ref } from "vue";
import { onSlideEnter, onSlideLeave, useSlideContext } from "@slidev/client";

const { $renderContext } = useSlideContext();

// HTML fades in on slide entry; it can't rely on $clicks since that starts at 0.
const isLive = ["slide", "presenter"].includes($renderContext.value);
const htmlShown = ref(!isLive);

onSlideEnter(async (to, from) => {
  if (!isLive || Number(from) > 1) return;
  setTimeout(() => (htmlShown.value = true), 200);
});
onSlideLeave((to) => {
  if (to === 1) htmlShown.value = false;
});
</script>

<template>
  <div class="hic-intro">
    <div class="vs-title hic-title">
      <span class="hic-word" :class="{ 'is-hidden': !htmlShown }">HTML</span>
      <span v-click="2" class="hic-in">
        in
        <svg class="hic-arrow" viewBox="0 0 36 12" aria-hidden="true">
          <path d="M1 6h32M27 1l6 5-6 5" />
        </svg>
      </span>
      <span v-click="1" class="hic-word">Canvas</span>
    </div>

    <div class="hic-diagram">
      <ul class="hic-words hic-words--html">
        <li v-click="3">Langage</li>
        <li v-click="4">Spécification</li>
        <li v-click="5">DOM</li>
        <li v-click="6">CSS</li>
      </ul>
      <span v-click="3" class="hic-rule" aria-hidden="true" />
      <ul class="hic-words hic-words--canvas">
        <li v-click="7">Élément HTML + APIs</li>
        <li v-click="8">2D</li>
        <li v-click="9">WebGL</li>
        <li v-click="10">WebGPU</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.hic-title {
  margin: 0 auto;
}

.hic-word {
  width: 4.7ch;
  transition:
    opacity 500ms var(--motion-ease),
    translate 600ms var(--motion-ease);
}

/* v-click hides with .slidev-vclick-hidden; HTML reuses the same look. */
.hic-word.is-hidden,
.hic-word.slidev-vclick-hidden {
  translate: 0 0.06em;
}

.hic-word.is-hidden {
  opacity: 0;
}

/* "in" sits between the two words, smaller, with an arrow drawing under it. */
.hic-in {
  position: relative;
  display: inline-block;
  color: var(--text-muted);
  font-size: 0.62em;
  font-weight: 600;
  letter-spacing: 0;
  transition: opacity 500ms var(--motion-ease);
}

.hic-arrow {
  position: absolute;
  top: 100%;
  left: 50%;
  width: 1em;
  translate: -50% 0.1em;
  overflow: visible;
  color: var(--accent);
  fill: none;
  stroke: currentColor;
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* Left column: what HTML gives you. Right column: the Canvas drawing APIs. */
.hic-diagram {
  display: grid;
  grid-template-columns: 1fr 3px 1fr;
  justify-content: center;
  column-gap: 90px;
  margin: 84px auto 0;
}

.hic-rule {
  justify-self: center;
  width: 3px;
  height: 100%;
  background: var(--line);
  transform-origin: top;
  transition: transform 600ms var(--motion-ease);
}

.hic-rule.slidev-vclick-hidden {
  transform: scaleY(0);
}

.hic-words {
  margin: 0;
  padding: 0;
  color: var(--text-secondary);
  font-size: 3rem;
  font-weight: 500;
  line-height: 1.35;
  list-style: none;
}

.hic-words li {
  padding: 9px 0;
  transition:
    opacity 300ms var(--motion-ease),
    translate 400ms var(--motion-ease);
}

.hic-words li.slidev-vclick-hidden {
  translate: 0 6px;
}

/* "Langage" waits for the rule to draw before it fades in. */
.hic-words--html li:first-child {
  transition-delay: 300ms;
}

.hic-words--html {
  text-align: right;
}

.hic-words--canvas {
  text-align: left;
}
</style>
