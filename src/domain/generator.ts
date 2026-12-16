import { isVictory, Tube } from './game';

export type Difficulty = 'beginner' | 'easy' | 'normal' | 'hard' | 'expert';

export const DIFFICULTIES: Record<Difficulty, { colors: number; tubes: number; label: string }> = {
  beginner: { colors: 3, tubes: 5, label: 'Principiante' },
  easy: { colors: 5, tubes: 7, label: 'Fácil' },
  normal: { colors: 7, tubes: 9, label: 'Normal' },
  hard: { colors: 9, tubes: 11, label: 'Difícil' },
  expert: { colors: 12, tubes: 14, label: 'Experto' },
};

function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromText(text: string): number {
  let seed = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    seed ^= text.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  return seed >>> 0;
}

export function generateLevel(difficulty: Difficulty, seed: number): Tube[] {
  const config = DIFFICULTIES[difficulty];

  for (let attempt = 0; attempt < 80; attempt += 1) {
    const random = mulberry32(seed + attempt * 0x9e3779b9);
    const tubes: Tube[] = [];

    for (let color = 0; color < config.colors; color += 1) {
      tubes.push([color, color, color, color]);
    }
    while (tubes.length < config.tubes) tubes.push([]);

    const scrambleSteps = 7 + config.colors;
    for (let step = 0; step < scrambleSteps; step += 1) {
      const reverseMoves: { from: number; to: number; amount: number }[] = [];
      for (let from = 0; from < tubes.length; from += 1) {
        const source = tubes[from];
        if (source.length === 0) continue;

        const color = source[source.length - 1];
        let runLength = 1;
        while (
          runLength < source.length &&
          source[source.length - runLength - 1] === color
        ) {
          runLength += 1;
        }
        const maxAmount = source.length === runLength ? runLength : runLength - 1;
        for (let amount = 1; amount <= maxAmount; amount += 1) {
          for (let to = 0; to < tubes.length; to += 1) {
            if (from === to || tubes[to].length + amount > 4) continue;
            if (tubes[to].length > 0 && tubes[to][tubes[to].length - 1] === color) continue;
            reverseMoves.push({ from, to, amount });
          }
        }
      }

      const mixedMoves = reverseMoves.filter((move) => tubes[move.to].length > 0);
      const choices = mixedMoves.length > 0 ? mixedMoves : reverseMoves;
      if (choices.length === 0) break;

      const move = choices[Math.floor(random() * choices.length)];
      for (let i = 0; i < move.amount; i += 1) {
        tubes[move.to].push(tubes[move.from].pop() as number);
      }
    }

    const hasMixedTube = tubes.some((tube) =>
      tube.some((color) => color !== tube[0]));
    if (!isVictory(tubes) && hasMixedTube) {
      return tubes;
    }
  }

  const fallback: Tube[] = [[0, 0, 0, 1], [1, 1, 1, 0]];
  for (let color = 2; color < config.colors; color += 1) {
    fallback.push([color, color, color, color]);
  }
  while (fallback.length < config.tubes) fallback.push([]);
  return fallback;
}

export function generateDailySeed(date = new Date(), version = 1): number {
  const iso = `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}-${date.getUTCDate()}-v${version}`;
  return seedFromText(iso);
}
