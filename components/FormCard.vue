<script setup lang="ts">
import { nextTick, ref, useId } from "vue";

const uid = useId();
const inputId = `${uid}-word`;
const messageId = `${uid}-message`;

const answer = ref("");
const error = ref("");
const solved = ref(false);

const formEl = ref<HTMLFormElement>();
const inputEl = ref<HTMLInputElement>();
const againEl = ref<HTMLButtonElement>();

// Accepted answers, accent- and article-insensitive ("Le mot magique" passes).
const MAGIC_WORDS = ["mot magique", "mot de passe"];

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(le|un) /, "");
}

// The class has to be removed and re-added around a reflow, otherwise the
// animation only plays on the first wrong answer.
function shake() {
  const el = formEl.value;
  if (!el) return;
  el.classList.remove("is-shaking");
  void el.offsetWidth;
  el.classList.add("is-shaking");
}

async function submit() {
  if (MAGIC_WORDS.includes(normalize(answer.value))) {
    solved.value = true;
    error.value = "";
    await nextTick();
    againEl.value?.focus();
    return;
  }

  error.value =
    answer.value.trim() === "" ? "Il faut taper quelque chose." : "Pas le bon mot.";
  shake();
  inputEl.value?.select();
}

async function restart() {
  solved.value = false;
  answer.value = "";
  error.value = "";
  await nextTick();
  inputEl.value?.focus();
}
</script>

<template>
  <form ref="formEl" autocomplete="off" novalidate @submit.prevent="submit">
    <template v-if="!solved">
      <h2>Ici, on entre sur invitation.</h2>

      <label :for="inputId">Taper le mot magique</label>

      <input
        :id="inputId"
        ref="inputEl"
        v-model="answer"
        name="word"
        type="text"
        autocorrect="off"
        spellcheck="false"
        :aria-describedby="messageId"
        :aria-invalid="error !== ''"
      />
      <button type="submit">Entrer</button>

      <p :id="messageId" role="status" aria-live="polite">{{ error }}</p>
    </template>

    <template v-else>
      <lucide-arrow-right aria-hidden="true" />
      <h2>Bienvenue dans la communauté.</h2>
      <p>Vous savez maintenant manipuler HTML-in-Canvas.</p>
      <button ref="againEl" type="button" @click="restart">Recommencer</button>
    </template>
  </form>
</template>

<style scoped>
form {
  --error: #c0392b;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: stretch;
  gap: 12px;
  width: 650px;
  margin: 0 auto;
  padding: 48px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: 0 30px 80px #1e355226;
}

form > h2 {
  grid-column: 1 / -1;
  margin: 0 0 20px;
  color: var(--text);
  font-size: 2.75rem;
  font-weight: 600;
  line-height: 1.1;
  text-wrap: balance;
}

form > label {
  grid-column: 1 / -1;
  color: var(--text-secondary);
  font-size: 1.75rem;
}

form > input {
  min-width: 0;
  padding: 16px 18px;
  color: var(--text);
  font: inherit;
  font-size: 1.5rem;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 6px;
}

form > input:hover {
  background: var(--bg-deep);
}

form > input:focus-visible {
  border-color: var(--line-strong);
  background: var(--bg);
  outline: 2px solid var(--accent-soft);
  outline-offset: 2px;
}

form > input[aria-invalid="true"] {
  border-color: var(--error);
}

form > button {
  padding: 16px 24px;
  font: inherit;
  font-size: 1.5rem;
  font-weight: 600;
  border-radius: 6px;
  cursor: pointer;
}

form > button[type="submit"] {
  color: #fff;
  background: var(--accent);
  border: 0;
}

form > button[type="submit"]:hover {
  background: var(--accent-bright);
}

form > button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

form > p {
  grid-column: 1 / -1;
  min-height: 1.2em;
  margin: 0;
  color: var(--error);
  font-size: 1.25rem;
  line-height: 1.2;
}

form.is-shaking {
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

/* Win state: one column, left aligned. */
form:has(> button[type="button"]) {
  display: flex;
  flex-direction: column;
  gap: 0;
  align-items: flex-start;
}

form:has(> button[type="button"]) > svg {
  width: 44px;
  height: 44px;
  margin-bottom: 20px;
  color: var(--accent);
  stroke-width: 2;
}

form:has(> button[type="button"]) > h2 {
  margin-bottom: 32px;
}

form:has(> button[type="button"]) > p {
  margin: 0 0 28px;
  color: var(--text-muted);
  font-size: 1.5rem;
  line-height: 1.4;
}

form > button[type="button"] {
  padding: 14px 24px;
  color: var(--accent);
  background: transparent;
  border: 1px solid var(--accent);
}

form > button[type="button"]:hover {
  color: #fff;
  background: var(--accent);
}
</style>
