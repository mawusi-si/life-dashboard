const four = [0, 1, 2, 3];
const LINES = [...four.map((r) => four.map((c) => r * 4 + c)), ...four.map((c) => four.map((r) => r * 4 + c)), four.map((i) => i * 5), four.map((i) => i * 3 + 3)];
// Full rows, columns and diagonals on a card of four by four.
export const bingoLines = (ticked) => LINES.filter((line) => line.every((i) => ticked[i])).length;
