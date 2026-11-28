/**
 * The native context menu (Shift+right-click) takes the keyboard focus, so the
 * Shift keyup never reaches the page. Slidev still thinks Shift is held and
 * reads the next Right arrow as "Shift+Right" — next slide — which skips every
 * remaining v-click. Release the modifiers as soon as their keyup may have
 * been swallowed by the menu or by another window.
 */
export function patchContextMenu() {
  const release = () => {
    for (const key of ["Shift", "Control", "Alt", "Meta"])
      window.dispatchEvent(new KeyboardEvent("keyup", { key }));
  };

  window.addEventListener(
    "contextmenu",
    (e) => {
      if (e.shiftKey) release();
    },
    true,
  );
  window.addEventListener("blur", release);
}
