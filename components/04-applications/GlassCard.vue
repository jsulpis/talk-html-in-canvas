<template>
  <article class="glass-card">
    <p class="eyebrow">radiancejs.dev</p>
    <h2>Radiance<br /><span>Lightweight, reactive WebGL library</span></h2>
    <p class="lead">
      A small toolkit for fragment shaders, post effects, and GPU simulations.
    </p>
    <ul>
      <li>Get started</li>
      <li>Examples</li>
    </ul>
  </article>
</template>

<style scoped>
/* Designed at 1040x480 (keep in sync with CARD_W / CARD_H in GlassBubble.vue). */
.glass-card {
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 1040px;
  height: 480px;
  border-radius: 32px;
  color: var(--text-body);
  font-family: Inter, sans-serif;
  text-align: left;
  user-select: text;
}

p,
h2,
ul {
  margin: 0;
}

.eyebrow {
  color: var(--accent);
  font-family: "JetBrains Mono", monospace;
  font-size: 26px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

h2 {
  color: var(--text);
  font-size: 60px;
  font-weight: 900;
  letter-spacing: -0.02em;
  line-height: 1;
  margin-block: 12px 16px;

  span {
    color: var(--text-secondary);
    font-weight: 700;
    font-size: .9em;
  }
}

.lead {
  font-size: 30px;
  line-height: 1.5;
  margin-bottom: 24px;
}

ul {
  display: flex;
  gap: 16px;
  padding: 0;
  list-style: none;
}

li {
  padding: 12px 24px;
  border: 3px solid var(--accent);
  border-radius: 999px;
  background: var(--bg);
  color: var(--accent);
  /* font-family: "JetBrains Mono", monospace; */
  font-size: 24px;
  font-weight: 600;

  &:first-child {
    background: var(--accent);
    color: white;
  }
}
</style>
