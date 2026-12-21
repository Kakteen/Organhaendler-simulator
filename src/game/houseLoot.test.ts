import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addStolenValuable,
  FRIDGE_BEER_COUNT,
  generateHouseValuables,
  getHouseShelfCashAmount,
  getHouseWealthTier,
  HOME_VALUABLE_SLOTS,
  MAX_STOLEN_VALUABLES,
  sellAllStolenValuables,
  sellStolenValuable,
  WEALTH_TIER_TOTAL_VALUE,
} from './houseLoot';
import type { StolenValuableItem } from '../types/game';

test('wealth tier sets exact total valuables value per house (rich=300, middle=200, poor=100)', () => {
  assert.equal(WEALTH_TIER_TOTAL_VALUE.rich, 300);
  assert.equal(WEALTH_TIER_TOTAL_VALUE.middle, 200);
  assert.equal(WEALTH_TIER_TOTAL_VALUE.poor, 100);

  for (let i = 0; i < 12; i++) {
    const poor = generateHouseValuables(`p-${i}`, 'Armes Haus', 'poor', i);
    const middle = generateHouseValuables(`m-${i}`, 'Mittelhaus', 'middle', i);
    const rich = generateHouseValuables(`r-${i}`, 'Villa', 'rich', i);

    assert.ok(poor.length >= 1 && poor.length <= 2, `poor count ${poor.length}`);
    assert.ok(middle.length >= 3 && middle.length <= 4, `middle count ${middle.length}`);
    assert.ok(rich.length >= 5 && rich.length <= 6, `rich count ${rich.length}`);

    for (const s of [...poor, ...middle, ...rich]) {
      assert.ok(s.slotIndex >= 0 && s.slotIndex < HOME_VALUABLE_SLOTS.length);
      assert.ok(s.item.value >= 5);
    }

    assert.equal(poor.reduce((sum, s) => sum + s.item.value, 0), 100);
    assert.equal(middle.reduce((sum, s) => sum + s.item.value, 0), 200);
    assert.equal(rich.reduce((sum, s) => sum + s.item.value, 0), 300);
  }
});

test('getHouseShelfCashAmount and getHouseWealthTier scale by district wealth', () => {
  assert.equal(getHouseWealthTier('rustmill'), 'rich');
  assert.equal(getHouseWealthTier('marktplatz'), 'rich');
  assert.equal(getHouseWealthTier('pinehurst'), 'poor');
  assert.equal(getHouseWealthTier('hafenviertel'), 'middle');

  for (let i = 0; i < 6; i++) {
    const richCash = getHouseShelfCashAmount('rich', i);
    const midCash = getHouseShelfCashAmount('middle', i);
    const poorCash = getHouseShelfCashAmount('poor', i);
    assert.ok(richCash > midCash);
    assert.ok(midCash > poorCash);
    assert.ok(poorCash > 0);
  }
});

test('fridge provides at least one beer per house', () => {
  assert.ok(FRIDGE_BEER_COUNT >= 1);
});

test('player inventory holds at most 5 stolen valuables and blocks duplicates', () => {
  assert.equal(MAX_STOLEN_VALUABLES, 5);
  let inv: StolenValuableItem[] = [];

  for (let i = 0; i < 5; i++) {
    const item: StolenValuableItem = {
      uid: `item-${i}`,
      templateId: 'val-tv',
      name: `Beute ${i}`,
      value: 100 + i * 25,
      sourceName: 'Testvilla',
      wealthTier: 'rich',
      visualKind: 'tv',
    };
    const res = addStolenValuable(inv, item);
    assert.equal(res.ok, true);
    inv = res.valuables;
  }

  assert.equal(inv.length, 5);

  const dup = addStolenValuable(inv.slice(0, 2), inv[0]);
  assert.equal(dup.ok, false);
  assert.equal(dup.valuables.length, 2);

  const sixth = addStolenValuable(inv, {
    uid: 'item-5',
    templateId: 'val-gold-bar',
    name: 'Goldbarren',
    value: 420,
    sourceName: 'Testvilla',
    wealthTier: 'rich',
    visualKind: 'gold',
  });
  assert.equal(sixth.ok, false);
  assert.equal(sixth.valuables.length, 5);
});

test('sellStolenValuable and sellAllStolenValuables credit cash and clear items', () => {
  const items: StolenValuableItem[] = [
    {
      uid: 'a',
      templateId: 'val-diamond-ring',
      name: 'Diamantring',
      value: 460,
      sourceName: 'Villa',
      wealthTier: 'rich',
      visualKind: 'jewelry',
    },
    {
      uid: 'b',
      templateId: 'val-tv',
      name: 'Fernseher',
      value: 180,
      sourceName: 'Haus',
      wealthTier: 'middle',
      visualKind: 'tv',
    },
  ];

  const single = sellStolenValuable(items, 100, 'a');
  assert.equal(single.ok, true);
  assert.equal(single.cash, 560);
  assert.equal(single.gained, 460);
  assert.equal(single.valuables.length, 1);

  const miss = sellStolenValuable(single.valuables, single.cash, 'nonexistent');
  assert.equal(miss.ok, false);
  assert.equal(miss.cash, 560);

  const all = sellAllStolenValuables(items, 50);
  assert.equal(all.ok, true);
  assert.equal(all.cash, 690);
  assert.equal(all.gained, 640);
  assert.equal(all.count, 2);
  assert.equal(all.valuables.length, 0);

  const empty = sellAllStolenValuables([], 50);
  assert.equal(empty.ok, false);
  assert.equal(empty.cash, 50);
});
