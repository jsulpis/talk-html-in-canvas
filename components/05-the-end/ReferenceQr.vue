<script setup lang="ts">
import { resolveAssetUrl } from "@slidev/client";
import { renderSVG } from "uqr";

const eventLogo = resolveAssetUrl("/devfest-lyon.png");

function renderQr(url?: string) {
  if (!url) {
    return "";
  }
  return renderSVG(url, {
    ecc: "M",
    border: 0,
    blackColor: "#101b2d",
    whiteColor: "#ffffff",
  });
}

const site = "https://jsulpis.dev";

const talkBaseUrl = "https://jsulpis.dev/fr/conferences/html-in-canvas";
// Display date is dd/mm/yyyy, URL uses yyyy-mm-dd.
function feedbackUrl(date?: string) {
  return date
    ? `${talkBaseUrl}/${date.split("/").reverse().join("-")}/feedback`
    : "";
}

const socials = [
  {
    label: "GitHub",
    href: "https://github.com/jsulpis",
    path: "M12 .5C5.73.5.5 5.73.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.55v-1.94c-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.05 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.19-1.49 3.15-1.18 3.15-1.18.62 1.59.23 2.76.11 3.05.73.8 1.18 1.83 1.18 3.08 0 4.41-2.7 5.38-5.26 5.67.41.35.78 1.05.78 2.12v3.14c0 .3.2.66.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5z",
  },
  {
    label: "Bluesky",
    href: "https://bsky.app/profile/jsulpis.dev",
    path: "M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z",
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/julien-sulpis",
    path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
  },
];
</script>

<template>
  <figure class="reference-qr">
    <div v-if="$event.date" class="reference-qr-sponsor">
      <span class="reference-qr-thanks">
        Merci à eux !
        <lucide-undo />
      </span>
      <img class="reference-qr-event" :src="eventLogo" alt="DevFest Lyon" />
    </div>

    <div
      class="reference-qr-code"
      v-html="renderQr(feedbackUrl($event.date) || talkBaseUrl)"
    />

    <div class="reference-qr-body">
      <div class="reference-qr-identity">
        <img
          v-if="$brand.logoHorizontal"
          class="reference-qr-logo"
          :src="$brand.logoHorizontal"
          alt="Scaleway"
        />
        <span class="reference-qr-name">Julien Sulpis</span>
        <span class="reference-qr-role">Lead Design System Developer</span>
      </div>

      <div class="reference-qr-links">
        <a class="reference-qr-site" :href="site">jsulpis.dev</a>
        <span class="reference-qr-icons"><lucide-globe /></span>
        <strong>@jsulpis</strong>
        <span class="reference-qr-icons">
          <a
            v-for="social in socials"
            :key="social.label"
            class="reference-qr-icon"
            :href="social.href"
            :aria-label="social.label"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path :d="social.path" fill="currentColor" />
            </svg>
          </a>
        </span>
      </div>

      <div class="reference-qr-foot">
        <div class="reference-qr-caption">
          <span class="reference-qr-mark" aria-hidden="true" />
          <span class="reference-qr-label">Slides &amp; références</span>
          <span class="reference-qr-url">{{ talkBaseUrl }}</span>
        </div>
      </div>
    </div>
  </figure>
</template>

<style scoped>
/* Same card language as the recap: surface, hairline border, soft shadow. */
.reference-qr {
  display: flex;
  align-items: center;
  gap: 48px;
  margin: auto;
  padding: 44px 52px 40px 44px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: 0 12px 30px #1e355214;
}

/* Pinned to the slide's top-right corner, outside the card layout. */
.reference-qr-sponsor {
  position: absolute;
  top: 68px;
  right: 106px;
  display: flex;
  align-items: center;
  gap: 20px;
}

.reference-qr-thanks {
  position: relative;
  color: var(--text-secondary);
  font-size: 1.75rem;

  svg {
    color: var(--text-muted);
    transform: rotate(190deg) scaleX(1.1);
    position: absolute;
    left: 75%;
    top: 95%;
    height: 3rem;
    width: auto;

    :deep(g) {
      stroke-width: 1.5px;
    }
  }
}

.reference-qr-event {
  flex: none;
  height: auto;
  width: 200px;
  padding: 6px 8px;
}

.reference-qr-code {
  display: flex;
  align-items: center;
  flex: none;
  width: 400px;
  padding-right: 24px;
}

.reference-qr-code :deep(svg) {
  display: block;
  width: 100%;
  height: auto;
}

.reference-qr-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-between;
  gap: 24px;
  min-width: 0;
}

.reference-qr-identity {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.reference-qr-name {
  color: var(--text);
  font-size: 3.5rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.reference-qr-role {
  color: var(--text-secondary);
  font-size: 2rem;
  font-weight: 400;
  line-height: 1.5;
}

/* Two aligned columns: handle on the left, its icons on the right. */
.reference-qr-links {
  display: grid;
  grid-template-columns: auto auto;
  justify-content: start;
  align-items: center;
  gap: 4px 16px;

  strong {
    color: var(--text);
    font-size: 1.75rem;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
}

.reference-qr-icons {
  display: flex;
  align-items: center;
  gap: 20px;

  svg {
    height: 32px;
    width: 32px;
  }
}

.reference-qr-site {
  color: var(--text);
  font-size: 1.75rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  text-decoration: none;

  svg {
    height: 1.125em;
    color: var(--text-muted);
  }
}

.reference-qr-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-body);
}

.reference-qr-icon svg {
  display: block;
  width: 32px;
  height: 32px;
}

.reference-qr-site:hover,
.reference-qr-icon:hover {
  color: var(--accent);
}

.reference-qr-foot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 56px;
}

/* Mark and text share a grid so the URL lines up under the label, not the mark. */
.reference-qr-caption {
  display: flex;
  flex-direction: column;
  column-gap: 1rem;
  row-gap: 10px;

  margin-top: 8px;
  padding-top: 8px;
  background-image: linear-gradient(to right, var(--line) 55%, transparent 55%);
  background-position: top left;
  background-repeat: repeat-x;
  background-size: 10px 2px;
}

.reference-qr-label {
  color: var(--accent-bright);
  font-family: "JetBrains Mono", monospace;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1;
}

.reference-qr-url {
  color: var(--text-muted);
  font-family: "JetBrains Mono", monospace;
  font-size: 1.3rem;
  line-height: 1.4;
}

.reference-qr-logo {
  display: block;
  flex: none;
  height: 2.75rem;
  width: auto;
  align-self: flex-start;
  margin-bottom: 20px;
}
</style>
