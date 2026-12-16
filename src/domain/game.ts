export type Tube = number[];

export type Move = { from: number; to: number; amount: number };

export const TUBE_CAPACITY = 4;

export function cloneTubes(tubes: Tube[]): Tube[] {
  return tubes.map((tube) => [...tube]);
}

export function isTubeComplete(tube: Tube): boolean {
  return tube.length === TUBE_CAPACITY &&
    tube.every((color) => color === tube[0]);
}

export function isVictory(tubes: Tube[]): boolean {
  return tubes.some(isTubeComplete) &&
    tubes.every((tube) => tube.length === 0 || isTubeComplete(tube));
}

export function pourableAmount(from: Tube, to: Tube): number {
  if (from.length === 0 || to.length >= TUBE_CAPACITY) return 0;
  const fromColor = from[from.length - 1];
  if (to.length > 0 && to[to.length - 1] !== fromColor) return 0;

  let amount = 0;
  for (let i = from.length - 1; i >= 0 && from[i] === fromColor; i -= 1) {
    amount += 1;
  }
  return Math.min(amount, TUBE_CAPACITY - to.length);
}

export function isValidMove(tubes: Tube[], from: number, to: number): boolean {
  return from >= 0 && to >= 0 && from < tubes.length && to < tubes.length &&
    from !== to && pourableAmount(tubes[from], tubes[to]) > 0;
}

export function applyMove(tubes: Tube[], move: Move): Tube[] {
  if (!isValidMove(tubes, move.from, move.to) ||
    !Number.isInteger(move.amount) ||
    move.amount <= 0 ||
    move.amount > pourableAmount(tubes[move.from], tubes[move.to])) {
    return tubes;
  }
  const next = cloneTubes(tubes);
  for (let i = 0; i < move.amount; i += 1) {
    next[move.to].push(next[move.from].pop() as number);
  }
  return next;
}

export function keyOf(tubes: Tube[]): string {
  return JSON.stringify(tubes.map((tube) => tube.join(',')).sort());
}

export function findSolution(start: Tube[], limit = 25000): Move[] | null {
  const queue: Tube[][] = [cloneTubes(start)];
  const seen = new Set<string>([keyOf(start)]);
  const parents = new Map<string, { previous: string | null; move: Move | null }>();
  parents.set(keyOf(start), { previous: null, move: null });
  let head = 0;

  while (head < queue.length && seen.size < limit) {
    const current = queue[head++];
    if (isVictory(current)) {
      const result: Move[] = [];
      let stateKey = keyOf(current);
      while (parents.get(stateKey)?.previous) {
        const parent = parents.get(stateKey) as { previous: string; move: Move };
        result.unshift(parent.move);
        stateKey = parent.previous;
      }
      return result;
    }

    for (let from = 0; from < current.length; from += 1) {
      for (let to = 0; to < current.length; to += 1) {
        if (!isValidMove(current, from, to)) continue;
        const amount = pourableAmount(current[from], current[to]);
        const next = applyMove(current, { from, to, amount });
        const nextKey = keyOf(next);
        if (seen.has(nextKey)) continue;
        seen.add(nextKey);
        parents.set(nextKey, { previous: keyOf(current), move: { from, to, amount } });
        queue.push(next);
      }
    }
  }
  return null;
}
