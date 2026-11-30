<script setup lang="ts">
import { ref, useId } from "vue";

const uid = useId();
const inputId = `${uid}-pseudo`;
const messageId = `${uid}-message`;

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
  console.log('subm')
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
  <form autocomplete="off" novalidate @submit.prevent="submit">
    <h2>Nouvelle partie</h2>
    <p class="description">Entrez votre pseudo pour commencer la partie.</p>

    <label :for="inputId">Pseudo</label>

    <input
      :id="inputId"
      ref="inputEl"
      v-model="pseudo"
      name="pseudo"
      type="text"
      maxlength="16"
      autocorrect="off"
      spellcheck="false"
      required
      :aria-describedby="messageId"
      :aria-invalid="error !== ''"
      @input="error = ''"
    />
    <button type="submit">Jouer</button>

    <p :id="messageId" class="field-error" role="status" v-if="error">
      <lucide-octagon-alert aria-hidden="true" />
      {{ error }}
    </p>
  </form>
</template>

<style scoped>
form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: stretch;
  gap: 16px;
  width: 650px;
  margin: 0 auto;
  padding: var(--pad, 48px);
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: 0 30px 80px #1e355226;
}

form > h2 {
  grid-column: 1 / -1;
  margin: 0;
  color: var(--text);
  font-size: 2.7rem;
  font-weight: 700;
  line-height: 1.05;
  text-wrap: balance;
}

form > .description {
  grid-column: 1 / -1;
  margin: -4px 0 0;
  color: var(--text-muted);
  font-size: 1.45rem;
  line-height: 1.35;
  text-wrap: balance;
}

form > label {
  grid-column: 1 / -1;
  margin-top: 12px;
  color: var(--text-secondary);
  font-size: 1.8rem;
  font-weight: 600;
}

form > input {
  min-width: 0;
  padding: 16px 20px;
  color: var(--text);
  font: inherit;
  font-size: 1.8rem;
  background: var(--bg);
  border: 1px solid var(--line-strong);
}

form > input:hover {
  background: var(--bg-deep);
}

form > input[aria-invalid="true"] {
  border-color: var(--error);
}

form > button {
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

form > button:hover {
  background: color-mix(in srgb, var(--accent), black 20%);
}

form > button:active {
  background: color-mix(in srgb, var(--accent), black 40%);
}

form > button:focus-visible,
form > input:focus-visible {
  outline: 4px solid var(--accent);
  outline-offset: 2px;
}

form > input:user-invalid:focus-visible {
  outline-color: var(--error);
}

form > .field-error {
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

form > .field-error svg {
  flex: none;
}

form > input.is-shaking {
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

/* Usages that need the form to reflow size a wrapper and give it
   `container: form-card / inline-size`. */

/* Narrow: one column, input and button full width. */
@container form-card (max-width: 649px) {
  form {
    --pad: 40px;
    grid-template-columns: minmax(0, 1fr);
  }
}

/* Wide: two panels, title and description on a tinted side. */
@container form-card (min-width: 850px) {
  form {
    --split: calc(50%);
    grid-template-columns: minmax(0, 2fr) minmax(0, 2fr);
    column-gap: calc(var(--pad, 48px) * 2);
    row-gap: 8px;
    background: linear-gradient(
      90deg,
      var(--bg) calc(var(--split) - 1px),
      var(--line) 0 var(--split),
      var(--surface) 0
    );
  }

  form > h2 {
    grid-area: 1 / 1;
  }

  form > .description {
    grid-area: 2 / 1 / span 2;
    margin-top: 8px;
  }

  form > label {
    grid-area: 1 / 2;
    align-self: end;
    margin-top: 0;
  }

  form > input {
    grid-area: 2 / 2;
  }

  form > button {
    grid-area: 3 / 2;
    padding-block: 18px;
    margin-top: 16px;
  }

  form > .field-error {
    grid-area: 4 / 2;
  }
}
</style>
