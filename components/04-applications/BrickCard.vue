<template>
  <div class="brick-card">
    <h2>HTML<br /><span>on bricks</span></h2>
  </div>
</template>

<style scoped>
@font-face {
  font-family: "A Dripping Marker";
  src: url("/GrimeSlimeDripping-Regular.ttf") format("opentype");
  ascent-override: 60%;
  descent-override: 10%;
  line-gap-override: 0%;
}

/* Designed at 1280x1024 (the 5/4 plane): the brick shader samples this as the
   text layer, and the decomposition shows it scaled down on the left. */
.brick-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 1280px;
  height: 1024px;
  color: #fff;
  text-align: center;

  &::selection {
    background: #754;
  }
}

.brick-card h2 {
  margin: 0;
  font-family: "A Dripping Marker", cursive;
  font-size: 400px;
  font-weight: 400;
  line-height: 0.5;
  transform: rotate(-3deg);
}

.brick-card h2 span {
  font-size: 0.5em;
}
</style>
