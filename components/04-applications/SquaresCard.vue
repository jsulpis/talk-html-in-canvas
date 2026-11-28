<template>
  <!-- Transparent background: the alpha channel of this card is the squares' mask. -->
  <article class="squares-card">
    <h2>HTML</h2>
    <p>in squares</p>
  </article>
</template>

<style scoped>
/* Designed at 800x640 (keep in sync with CARD_W / CARD_H in SquaresTitle.vue). */
.squares-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
  width: 800px;
  height: 640px;
  color: #000;
  font-family: Inter, sans-serif;
  text-align: center;
  line-height: 1;
  user-select: text;
}

h2 {
  margin: 0;
  font-size: 230px;
  font-weight: 900;
  letter-spacing: -0.02em;
}

p {
  margin: 0;
  font-size: 64px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
</style>
