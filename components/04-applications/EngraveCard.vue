<script setup lang="ts">
defineProps<{ blur?: boolean }>();
</script>

<template>
  <article class="engrave-card" :class="{ 'is-blurred': blur }">
    <h2>HTML</h2>
    <p>in stone</p>
  </article>
</template>

<style scoped>
/* Cinzel with tighter vertical metrics, so the text selection is only as tall as
   the capitals (cap height 0.70em). The original ascent/descent are 0.976/0.372,
   which makes the selection 1.35em tall.
   ponytail: pinned gstatic URL (Cinzel v26 latin), update it if the font is re-versioned. */
@font-face {
  font-family: "Cinzel Tight";
  font-weight: 400 900;
  src: url("https://fonts.gstatic.com/s/cinzel/v26/8vIJ7ww63mVu7gt79mT7PkRXMw.woff2")
    format("woff2");
  ascent-override: 76%;
  descent-override: 6%;
  line-gap-override: 0%;
}

/* Designed at 800x640 (keep in sync with CARD_W / CARD_H in StoneEngraving.vue): the engraving depth is the darkness of this card (black text on white). */
.engrave-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
  width: 800px;
  height: 640px;
  color: #000;
  background: #fff;
  font-family: "Cinzel Tight", Georgia, serif;
  font-weight: 600;
  text-align: center;
  user-select: text;
  line-height: 1;
  /* Line box 0.95em + 0.025em padding on each side = the original 1em, and the
     selection only covers the line box. The baseline still ends up 0.048em lower: put it back. */
  --baseline-fix: -0.048em;

  &::selection {
    background: #515151;
    color: #fff;
  }
}

/* A soft edge turns the letters into bevelled grooves instead of vertical walls. */
.is-blurred {
  filter: blur(1px);
}

h2 {
  margin: 0;
  position: relative;
  top: var(--baseline-fix);
  font-size: 230px;
  padding-block: 0.025em;
  letter-spacing: 0.04em;
}

p {
  margin: 0;
  position: relative;
  top: var(--baseline-fix);
  font-size: 68px;
  padding-block: 0.025em;
  letter-spacing: 0.08em;
}
</style>
