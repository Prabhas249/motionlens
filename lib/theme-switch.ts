// A theme flip changes color, background, border and shadow on nearly every
// element at once. Every transition on those properties starts together, so the
// whole page cross-fades and smears instead of snapping. Kill transitions for
// the frames the new theme paints, then put them back.
export function setThemeWithoutTransition(
  setTheme: (theme: string) => void,
  next: string,
) {
  const css = document.createElement("style");
  css.textContent = "*,*::before,*::after{transition:none !important}";
  document.head.appendChild(css);

  setTheme(next);

  // Reading a computed style forces the browser to commit the new colours
  // before transitions are allowed back on.
  void window.getComputedStyle(document.body).opacity;

  requestAnimationFrame(() => {
    requestAnimationFrame(() => css.remove());
  });
}
