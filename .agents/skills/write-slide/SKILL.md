---
name: write-slide
description: Write, edit, or move a slide in the deck. Use when asked to add, write, edit, or reorder a slide, or to add a new section to the deck.
---

# Write a slide

Generic Slidev syntax (frontmatter, clicks, code highlighting): see `.agents/skills/slidev`. This file covers only this deck's setup.

## 1. Pick the file

- `slides.md`: headmatter plus cover, then `src:` imports of `pages/01-why.md`, `02-what.md`, `03-how.md`.
- Slide belongs to an existing section: edit that `pages/0N-*.md`.
- New section: create `pages/0N-name.md`, add its `src:` entry in `slides.md`, and update `items:` in the agenda slide of every section file (each lists all sections).

## 2. Pick the layout

- `agenda`: first slide of each section file. `active: N` (1-based section), `items:` lists the sections.
- `vs`: two-column split. Props: `title`, `subtitle`, `side: html | canvas`, `highlight: true`, `divider: true` (section title card), `class`, `tree` (accessibility tree shown by `SemanticsPanel`). Left column, then `::right::`, then the right column.
- `default`: full-width content, vertically centered. Footer is added automatically.
- `cover`: only the first slide of `slides.md`.

Layouts live in `layouts/`. Don't pass a footer label; the layouts set it.

## 3. Build the content

- Components in `components/` are auto-registered. Use them as tags and pass props as attributes. Check the list before writing new markup (e.g. `CompareTable`, `CodePanel`, `SemanticsPanel`, `FormCard`, `CtaButton`).
- Reveal steps: `v-click`, `v-click="N"`, or `clicks: N` in frontmatter with `$clicks` in bindings.
- Code: fenced blocks, with line highlights like ` ```html {|1,2} `. Wrap in `<CodePanel>` inside `default` slides. Shrink code with `:deep(.code-panel) { --slidev-code-font-size: 1.5rem; }` in the slide's own `<style>`.
- Non-trivial content (more than a few lines of markup, script, or styles) goes in its own view component in `components/`, and the slide only uses the tag. Keep it inline only when it is a few lines.
- Slide-specific CSS goes in a `<style>` block in the page file (see `pages/03-how.md`) when the content stays inline. Shared CSS goes in a component.
- Colors and fonts: use the variables already in use (`--text`, `--text-body`, `--text-muted`, `--text-faint`, `--accent`, `--line`). Code and labels use JetBrains Mono; numbers use Space Grotesk.

## 4. Copy

- Write in French, matching the neighbouring slides. Use « » quotes in labels.
- Speaker is Julien Sulpis; footer `@jsulpis` is automatic.

## 5. Verify

- Dev server: `pnpm dev`, then http://localhost:3030. It hot-reloads.
- Slide numbers shift when you insert. Confirm with the slidev MCP tools (`slidev-list-slides`, `slidev-get-slide`).
- Verify the rendered output visually every time, not just the source. Navigate with `slidev-goto-slide`, then take a screenshot with any available CLI or MCP (e.g. the `playwright-cli` skill). Check the image for overflow, overlap, clipping, and clicks that reveal in the right order. Fix and re-check until it looks right.

## Output

Report the file edited and the slide's new number. Keep it to one or two lines.
