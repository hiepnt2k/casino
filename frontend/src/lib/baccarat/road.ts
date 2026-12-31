import type { BacSide, BacWinner } from './engine';

export const ROAD_ROWS = 6;

export interface RoadMark {
  col: number;
  row: number;
  /** Null when the shoe opened with ties and no side has won yet. */
  side: BacSide | null;
  ties: number;
}

/**
 * The "big road": each streak runs down its own column, turning right when it reaches the
 * bottom or an earlier mark. Ties are noted on the mark before them.
 */
export function bigRoad(history: BacWinner[]): RoadMark[] {
  const marks: RoadMark[] = [];
  const taken = new Set<string>();
  let streakCol = 0;
  for (const winner of history) {
    const last = marks.at(-1);
    if (winner === 'tie') {
      if (last) last.ties += 1;
      else marks.push({ col: 0, row: 0, side: null, ties: 1 });
      continue;
    }
    if (last?.side === null) {
      last.side = winner;
      taken.add('0,0');
      continue;
    }
    let col = 0;
    let row = 0;
    if (last && last.side === winner) {
      const down = last.row + 1;
      // Once a streak has turned right it stays in its row.
      const turned = last.col > streakCol;
      const free = !turned && down < ROAD_ROWS && !taken.has(`${last.col},${down}`);
      col = free ? last.col : last.col + 1;
      row = free ? down : last.row;
    } else if (last) {
      streakCol += 1;
      while (taken.has(`${streakCol},0`)) streakCol += 1;
      col = streakCol;
    }
    taken.add(`${col},${row}`);
    marks.push({ col, row, side: winner, ties: 0 });
  }
  return marks;
}
