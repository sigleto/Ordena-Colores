import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMove, findSolution, isValidMove, isVictory, keyOf, pourableAmount,
} from '../src/domain/game';
import { DIFFICULTIES, generateLevel, generateDailySeed } from '../src/domain/generator';

test('validates and applies partial pours', () => {
  const tubes = [[1, 1, 2, 2], [2], [], []];
  assert.equal(isValidMove(tubes, 0, 1), true);
  assert.equal(pourableAmount(tubes[0], tubes[1]), 2);
  const next = applyMove(tubes, { from: 0, to: 1, amount: 1 });
  assert.deepEqual(next, [[1, 1, 2], [2, 2], [], []]);
  assert.equal(applyMove(tubes, { from: 0, to: 1, amount: 3 }), tubes);
});

test('rejects incompatible and full tubes', () => {
  const tubes = [[1, 1, 1, 1], [2, 2, 2, 2], [], []];
  assert.equal(isValidMove(tubes, 0, 1), false);
  assert.equal(isValidMove(tubes, 0, 0), false);
  assert.equal(isValidMove(tubes, 0, 2), true);
});

test('detects victory', () => {
  assert.equal(isVictory([[0, 0, 0, 0], [1, 1, 1, 1], []]), true);
  assert.equal(isVictory([[0, 0, 1, 0], []]), false);
  assert.equal(isVictory([[], []]), false);
});

test('distinguishes tube states with multi-digit color IDs', () => {
  assert.notEqual(keyOf([[1, 1, 11, 1]]), keyOf([[11, 1, 1, 1]]));
  assert.equal(keyOf([[0, 0], [1], []]), keyOf([[], [1], [0, 0]]));
});

test('undo restores a previous state', () => {
  const before = [[1, 1, 2, 2], [], []];
  const after = applyMove(before, { from: 0, to: 1, amount: 2 });
  assert.equal(before[0].length, 4);
  assert.equal(after[0].length, 2);
  assert.equal(after[1].length, 2);
});

test('generator is deterministic and produces solvable boards', () => {
  for (const difficulty of Object.keys(DIFFICULTIES) as (keyof typeof DIFFICULTIES)[]) {
    const first = generateLevel(difficulty, 123456);
    const second = generateLevel(difficulty, 123456);
    assert.deepEqual(first, second);
    assert.ok(first.length >= DIFFICULTIES[difficulty].tubes);
    assert.equal(isVictory(first), false);
    assert.ok(first.some((tube) => tube.some((color) => color !== tube[0])));
    assert.equal(first.flat().length, DIFFICULTIES[difficulty].colors * 4);
    assert.ok(first.every((tube) => tube.length <= 4));
    const solution = findSolution(first, 10000);
    assert.ok(solution !== null);
    assert.ok(solution.length > 1);
    let solved = first;
    for (const move of solution) solved = applyMove(solved, move);
    assert.equal(isVictory(solved), true);
  }
});

test('daily seed is deterministic by date', () => {
  const date = new Date('2026-12-16T00:00:00Z');
  assert.equal(generateDailySeed(date), generateDailySeed(date));
});
