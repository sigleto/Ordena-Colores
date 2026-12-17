import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultSave } from '../src/persistence';
import { purchaseOrEquipTube, TUBE_SKINS } from '../src/shop';

test('purchases an affordable skin, deducts coins, and equips it', () => {
  const result = purchaseOrEquipTube(defaultSave, 'lab');
  assert.equal(result.result, 'purchased');
  assert.equal(result.save.coins, defaultSave.coins - 80);
  assert.ok(result.save.purchased.includes('lab'));
  assert.equal(result.save.equipped.tube, 'lab');
});

test('does not alter the save if the player cannot afford a skin', () => {
  const poorSave = { ...defaultSave, coins: 79 };
  const result = purchaseOrEquipTube(poorSave, 'lab');
  assert.equal(result.result, 'insufficient');
  assert.equal(result.save, poorSave);
});

test('equips an owned skin without charging again', () => {
  const ownedSave = {
    ...defaultSave,
    purchased: [...defaultSave.purchased, 'lab'],
  };
  const result = purchaseOrEquipTube(ownedSave, 'lab');
  assert.equal(result.result, 'equipped');
  assert.equal(result.save.coins, ownedSave.coins);
  assert.equal(result.save.equipped.tube, 'lab');
});

test('prevents repurchasing an equipped skin and rejects unknown items', () => {
  const equipped = purchaseOrEquipTube(defaultSave, 'crystal');
  assert.equal(equipped.result, 'already-equipped');
  const unknown = purchaseOrEquipTube(defaultSave, 'missing');
  assert.equal(unknown.result, 'unknown-item');
  assert.equal(TUBE_SKINS.some((item) => item.id === 'missing'), false);
});
