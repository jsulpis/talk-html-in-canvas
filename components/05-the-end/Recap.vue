<script setup lang="ts">
type Part = string | { code: string };
type RecapCard = {
  num: string;
  title: string;
  items: Part[][];
};

const cards: RecapCard[] = [
  {
    num: "01",
    title: "Pourquoi ?",
    items: [
      ["le canvas est une image"],
      ["interactions, accessibilité, layout"],
    ],
  },
  {
    num: "02",
    title: "Quoi ?",
    items: [
      ["HTML → snapshot → texture → canvas"],
      ["sémantique du HTML + graphismes du canvas"],
      ["incubation (WICG)"],
    ],
  },
  {
    num: "03",
    title: "Comment ?",
    items: [
      [
        "attributs ",
        { code: 'content="drawable"' },
        " + ",
        { code: "drawable" },
      ],
      ["nouvelles méthodes dans les 3 APIs canvas"],
      ["Événement ", { code: "paint" }, " + ", { code: "requestPaint()" }],
      [
        "hit testing : ",
        { code: "updateElementGeometry()" },
        " + ",
        { code: "DOMMatrix" },
      ],
    ],
  },
  {
    num: "04",
    title: "Applications",
    items: [
      ["Contenus riches accessibles"],
      ["dupliquer le DOM visuellement"],
      ["HTML comme texture"],
      ["Exporter du HTML comme image ou vidéo"]
    ],
  },
];
</script>

<template>
  <section class="recap">
    <div
      v-for="(card, index) in cards"
      :key="card.num"
      class="recap-card"
      v-click="index + 1"
    >
      <header>
        <span class="recap-num">{{ card.num }}</span>
        <h2>{{ card.title }}</h2>
      </header>
      <ul>
        <li v-for="(item, i) in card.items" :key="i">
          <template v-for="(part, j) in item" :key="j">
            <code v-if="typeof part !== 'string'">{{ part.code }}</code>
            <template v-else>{{ part }}</template>
          </template>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.recap {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 36px 56px;
  margin-inline: -3rem;
}

.recap-card {
  padding: 30px 38px 32px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: 0 12px 30px #1e355214;
}

.recap-card header {
  display: flex;
  align-items: center;
  gap: 18px;
  padding-bottom: 16px;
  margin-bottom: 20px;
  border-bottom: 2px solid var(--line);
}

.recap-num {
  color: var(--accent-soft);
  font-family: "JetBrains Mono", monospace;
  font-size: 1.8rem;
  font-weight: 700;
  letter-spacing: 2px;
}

.recap-card h2 {
  margin: 0;
  color: var(--text);
  font-size: 2.5rem;
  font-weight: 600;
  line-height: 1.1;
}

.recap-card ul {
  margin: 0;
  padding-left: 1.1em;
  list-style: square;
}

.recap-card li {
  margin-bottom: 12px;
  color: var(--text-body);
  font-size: 1.8rem;
  line-height: 1.3;
}

.recap-card li:last-child {
  margin-bottom: 0;
}

.recap-card li::marker {
  color: var(--accent);
}

.recap-card code {
  color: var(--accent-bright);
  font-family: "JetBrains Mono", monospace;
  font-size: 0.9em;
}
</style>
