// Masonry packing for a CSS grid. Browsers have no native masonry yet, so on a grid with small fixed rows
// each child spans as many rows as its height needs, and dense placement fills the holes.
// The CSS turns it on by setting --masonry-gap (the vertical space between items) along with
// grid-auto-rows and row-gap: 0. Where that variable is unset, children are left alone.
(function () {
  /** Packs the children of a grid container, keeping spans up to date as their content changes. */
  function masonry(container) {
    const observer = new ResizeObserver(entries => {
      const style = getComputedStyle(container);
      const gap = parseFloat(style.getPropertyValue("--masonry-gap"));
      const row = parseFloat(style.gridAutoRows);
      for (const { target } of entries) {
        if (Number.isNaN(gap) || Number.isNaN(row) || row <= 0) {
          target.style.gridRowEnd = "";
        } else if (target.offsetHeight > 0) {
          target.style.gridRowEnd = `span ${Math.ceil((target.offsetHeight + gap) / row)}`;
        }
      }
    });
    for (const child of container.children) observer.observe(child);
  }

  window.SpotifyPersona = window.SpotifyPersona || {};
  window.SpotifyPersona.masonry = masonry;
})();
