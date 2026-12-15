const size = 4;

export function toggle(board: boolean[], index: number): boolean[] {
  const next = [...board];
  const row = Math.floor(index / size), col = index % size;
  for (const [r, c] of [[row, col], [row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]]) {
    if (r >= 0 && r < size && c >= 0 && c < size) next[r * size + c] = !next[r * size + c];
  }
  return next;
}

export const isSolved = (board: boolean[]) => board.every((light) => !light);

export function initialPuzzle() {
  return [0, 2, 5, 8, 11, 14].reduce(toggle, Array<boolean>(size * size).fill(false));
}

export function newPuzzle() {
  // Legal moves from all-off guarantee a solvable puzzle.
  let board = Array<boolean>(size * size).fill(false);
  for (let i = 0; i < size * size; i++) if (Math.random() < 0.5) board = toggle(board, i);
  return isSolved(board) ? toggle(board, 0) : board;
}
