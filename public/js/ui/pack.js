// Packs cards like bricks. A card keeps its column while the page is open, so nothing jumps when one grows.
const columnOf = new WeakMap(), shape = new WeakMap(), GAP = 16;

export function packCards(root) {
  for (const grid of root.querySelectorAll('.cols:not(.one)')) {
    const cards = [...grid.children], columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    if (columns < 2) { cards.forEach((c) => c.style.removeProperty('grid-area')); shape.delete(grid); continue; }
    const now = `${columns}:${cards.length}`, heights = cards.map((c) => c.offsetHeight + GAP);
    if (shape.get(grid) !== now) {
      const filled = Array(columns).fill(0);
      cards.forEach((c, i) => { const col = filled.indexOf(Math.min(...filled)); columnOf.set(c, col); filled[col] += heights[i]; });
      shape.set(grid, now);
    }
    const top = Array(columns).fill(1);
    cards.forEach((c, i) => {
      const col = Math.min(columnOf.get(c) ?? 0, columns - 1);
      c.style.gridArea = `${top[col]} / ${col + 1} / span ${heights[i]} / auto`;
      top[col] += heights[i];
    });
  }
}
// After cards are put in a new order they are dealt out afresh.
export const repack = (root) => root.querySelectorAll('.cols').forEach((g) => shape.delete(g));
