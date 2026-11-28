<script setup lang="ts">
import { ref, useId } from "vue";

const uid = useId();
const errorId = `${uid}-error`;
const titleId = useId();

const pseudo = ref("");
const error = ref("");
const inputEl = ref<HTMLInputElement>();

// Remove and re-add around a reflow, or the shake only plays once.
function shake() {
  const el = inputEl.value;
  if (!el) return;
  el.classList.remove("is-shaking");
  void el.offsetWidth;
  el.classList.add("is-shaking");
}

function submit() {
  if (pseudo.value.trim() !== "") {
    error.value = "";
    return;
  }

  error.value = "Il te faut un pseudo pour continuer.";
  shake();
  inputEl.value?.select();
}
</script>

<template>
  <div class="layout-demo">
    <form
      class="start-card"
      autocomplete="off"
      novalidate
      :aria-labelledby="titleId"
      @submit.prevent="submit"
    >
      <h3 :id="titleId">Nouvelle partie</h3>
      <p>Entrez votre pseudo pour commencer la partie.</p>
      <label for="pseudo">Pseudo</label>
      <input
        id="pseudo"
        ref="inputEl"
        v-model="pseudo"
        name="pseudo"
        @input="error = ''"
        type="text"
        maxlength="16"
        required
        :aria-describedby="errorId"
        :aria-invalid="error !== ''"
      />
      <button type="submit">Jouer</button>
      <p :id="errorId" v-if="error" class="field-error" role="status" aria-live="polite">
        <lucide-octagon-alert aria-hidden="true" />
        {{ error }}
      </p>
    </form>
  </div>
</template>

<style scoped>
/* Native CSS resize: the wrapper is the container, the card queries it. */
.layout-demo {
  width: min(720px, 100%);
  min-width: 500px;
  max-width: 1080px;
  overflow: hidden;
  resize: horizontal;
  container-type: inline-size;
  container-name: demo;
  box-shadow: 0 30px 80px #1e355226;
}

.start-card {
  --pad: 40px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  padding: var(--pad);
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--line);
}

h3 {
  margin: 0;
  color: var(--text);
  font-size: 2.7rem;
  font-weight: 700;
  line-height: 1.05;
  text-wrap: balance;
}

p {
  margin: -4px 0 0;
  color: var(--text-muted);
  font-size: 1.45rem;
  line-height: 1.35;
  text-wrap: balance;
}

label {
  margin-top: 12px;
  color: var(--text-secondary);
  font-size: 1.8rem;
  font-weight: 600;
  /* line-height: 1; */
}

input {
  min-width: 0;
  padding: 16px 20px;
  color: var(--text);
  font: inherit;
  font-size: 1.8rem;
  background: var(--bg);
  border: 1px solid var(--line-strong);
}

input:hover {
  background: var(--bg-deep);
}

input[aria-invalid="true"] {
  border-color: var(--error);
}

.field-error {
  display: flex;
  grid-column: 1 / -1;
  gap: 8px;
  align-items: center;
  min-height: 1.2em;
  margin: 0;
  color: var(--error);
  font-size: 1.5rem;
  line-height: 1.2;
}

.field-error svg {
  flex: none;
}

input.is-shaking {
  animation: form-shake 400ms;
}

@keyframes form-shake {
  20% {
    transform: translateX(-6px);
  }

  40% {
    transform: translateX(6px);
  }

  60% {
    transform: translateX(-4px);
  }

  80% {
    transform: translateX(4px);
  }
}

button:focus-visible,
input:focus-visible {
  outline: 4px solid var(--accent);
  outline-offset: 2px;
}

input:user-invalid:focus-visible {
  outline-color: var(--error);
}

button {
  padding: 16px 30px;
  color: #fff;
  font: inherit;
  font-size: 1.8rem;
  font-weight: 600;
  background: var(--accent);
  border: 0;
  cursor: pointer;
  transition: background 150ms ease;
}

button:hover {
  background: color-mix(in srgb, var(--accent), black 20%);
}

button:active {
  background: color-mix(in srgb, var(--accent), black 40%);
}

/* Medium: input and button share one row. */
@container demo (min-width: 650px) {
  .start-card {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  h3,
  p,
  label {
    grid-column: 1 / -1;
  }
}

/* Wide: two panels, title and description on a tinted side. */
@container demo (min-width: 850px) {
  .start-card {
    --split: calc(50%);
    grid-template-columns: minmax(0, 2fr) minmax(0, 2fr);
    column-gap: calc(var(--pad) * 2);
    row-gap: 8px;
    background: linear-gradient(
      90deg,
      var(--bg) calc(var(--split) - 1px),
      var(--line) 0 var(--split),
      var(--surface) 0
    );
  }

  h3 {
    grid-area: 1 / 1;
  }

  p:not(.field-error) {
    grid-area: 2 / 1 / span 2;
    margin-top: 8px;
  }

  label {
    grid-area: 1 / 2;
    align-self: end;
    margin-top: 0;
  }

  input {
    grid-area: 2 / 2;
  }

  button {
    grid-area: 3 / 2;
    padding-block: 18px;
    margin-top: 16px;
  }

  .field-error {
    grid-area: 4 / 2;
  }
}
</style>
