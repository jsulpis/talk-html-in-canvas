<template>
  <section class="solutions">
    <div class="solutions-col" v-click>
      <h2>HTML <lucide-arrow-right /> SVG <lucide-arrow-right /> Image <lucide-arrow-right /> Canvas</h2>
      <ul>
        <li>Élément <code>&lt;foreignObject&gt;</code></li>
        <li>Cloner le HTML + inliner les styles</li>
        <li>Pixeliser le SVG</li>
        <li>Utiliser l'image comme texture</li>
      </ul>
    </div>
    <div class="solutions-col" v-click>
      <h2>HTML <lucide-arrow-right /> Canvas <lucide-arrow-right /> Canvas</h2>
      <ul>
        <li>Parser le HTML et les feuilles de style</li>
        <li>Recalculer styles et layout</li>
        <li>Dessiner le HTML dans un canvas 2D</li>
        <li>Utiliser le canvas comme texture</li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.solutions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  max-width: 1400px;
  margin-inline: auto;
  gap: 100px;
}

.solutions h2 {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 0.25em;
  margin: 0 0 32px;
  padding-bottom: 18px;
  color: var(--text-muted);
  font-family: "JetBrains Mono", monospace;
  font-size: 2.2rem;
  font-weight: 700;
  letter-spacing: 1px;
  text-transform: uppercase;
  border-bottom: 2px solid var(--line);
}

.solutions h2 svg {
  flex: none;
  width: 0.9em;
  height: 0.9em;
  color: var(--text-muted);
  stroke-width: 3;
}

.solutions ul {
  margin: 0;
  padding-left: 1.1em;
  list-style: square;
}

.solutions li {
  margin-bottom: 22px;
  color: var(--text-body);
}

.solutions li::marker {
  color: var(--accent);
}

.solutions code {
  color: var(--accent-bright);
  font-family: "JetBrains Mono", monospace;
  font-size: 0.9em;
}
</style>
