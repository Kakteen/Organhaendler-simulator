import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOakbridgeBuildingDoors,
  CROWBAR_ITEM_ID,
  CROWBAR_PRICE,
  isCrowbarOwned,
  isNighttimeForRespawn,
  resolveBuildingDoorAction,
  shouldNpcRespawnOnNightfall,
  shouldTriggerNightRespawn,
} from './buildingDoors';
import { OAKBRIDGE_SUBURBAN_HOUSES } from './worldLayout';
import { WEAPON_PROGRESSION, WEAPON_SHOP_ITEMS } from './worldData';

describe('Enterable buildings and crowbar break-in', () => {
  it('registers all 21 private homes and 9 closed public buildings', () => {
    const doors = buildOakbridgeBuildingDoors();
    const homes = doors.filter((d) => !d.isPublic);
    const publics = doors.filter((d) => d.isPublic);
    assert.equal(homes.length, OAKBRIDGE_SUBURBAN_HOUSES.length);
    assert.equal(publics.length, 9);
    assert.ok(homes.every((h) => h.requiresCrowbar && h.template === 'home'));
    assert.ok(publics.every((p) => !p.requiresCrowbar));
  });

  it('prices the crowbar appropriately in the weapons store without blocking progression', () => {
    const crowbar = WEAPON_SHOP_ITEMS.find((w) => w.id === CROWBAR_ITEM_ID);
    assert.ok(crowbar, 'Crowbar must exist in WEAPON_SHOP_ITEMS');
    assert.equal(crowbar.price, CROWBAR_PRICE);
    assert.ok(crowbar.price >= 200 && crowbar.price <= 450);
    assert.equal(crowbar.isGear, true);
    assert.ok(!WEAPON_PROGRESSION.some((w) => w.id === CROWBAR_ITEM_ID));
  });

  it('allows free entry to public places and requires crowbar for locked private homes', () => {
    const doors = buildOakbridgeBuildingDoors();
    const police = doors.find((d) => d.id === 'pub-police')!;
    const home = doors.find((d) => d.id === 'home-0')!;

    assert.equal(resolveBuildingDoorAction(police, false, false), 'enter');
    assert.equal(resolveBuildingDoorAction(home, false, false), 'locked');
    assert.equal(resolveBuildingDoorAction(home, true, false), 'break_in');
    assert.equal(resolveBuildingDoorAction(home, false, true), 'enter');

    assert.equal(isCrowbarOwned([], []), false);
    assert.equal(isCrowbarOwned([CROWBAR_ITEM_ID], []), true);
    assert.equal(isCrowbarOwned([], [CROWBAR_ITEM_ID]), true);
  });

  it('places every building door safely outside its wall collider so exiting never traps the player', () => {
    const PLAYER_RADIUS = 0.42;
    const doors = buildOakbridgeBuildingDoors();
    const publicHalfDepths: Record<string, { cx: number; cz: number; halfD: number }> = {
      'pub-police': { cx: -10.0, cz: -14.2, halfD: 10.5 / 2 },
      'pub-rathaus': { cx: 16.5, cz: -14.2, halfD: 12.0 / 2 },
      'pub-cafe-main': { cx: -11.0, cz: 10.2, halfD: 8.5 / 2 },
      'pub-clothing': { cx: 16.0, cz: 10.2, halfD: 8.5 / 2 },
      'pub-motel': { cx: 12.0, cz: -112.0, halfD: 9.0 / 2 },
      'pub-clinic': { cx: -82.0, cz: -14.4, halfD: 10.0 / 2 },
      'pub-cafe-river': { cx: 14.0, cz: 84.2, halfD: 8.0 / 2 },
      'pub-fish': { cx: 102.0, cz: 10.75, halfD: 10.5 / 2 },
      'pub-cabin': { cx: -134.0, cz: 85.0, halfD: 4.0 / 2 },
    };

    for (const door of doors) {
      if (door.isPublic) {
        const meta = publicHalfDepths[door.id];
        assert.ok(meta, `Missing half-depth metadata for ${door.id}`);
        const dist = Math.hypot(door.doorX - meta.cx, door.doorZ - meta.cz);
        assert.ok(
          dist - meta.halfD >= PLAYER_RADIUS + 0.35,
          `${door.name} door is too close to collider wall (clearance=${(dist - meta.halfD).toFixed(2)}m)`,
        );
      } else {
        const h = OAKBRIDGE_SUBURBAN_HOUSES[door.houseIndex!];
        const halfD = (8.6 * h.scale + 1.8) * 0.5;
        const dist = Math.hypot(door.doorX - h.x, door.doorZ - h.z);
        assert.ok(
          dist - halfD >= PLAYER_RADIUS + 0.45,
          `${door.name} door is too close to house collider (clearance=${(dist - halfD).toFixed(2)}m)`,
        );
      }
    }
  });
});

describe('Nighttime NPC respawn', () => {
  it('triggers respawn when crossing into nightfall (22:00) or jumping from day to night', () => {
    assert.equal(shouldTriggerNightRespawn(21 * 60 + 55, 22 * 60 + 1), true);
    assert.equal(shouldTriggerNightRespawn(13 * 60 + 30, 23 * 60), true);
    assert.equal(shouldTriggerNightRespawn(12 * 60, 13 * 60), false);
    assert.equal(shouldTriggerNightRespawn(22 * 60 + 10, 22 * 60 + 30), false);
    assert.equal(isNighttimeForRespawn(22 * 60), true);
    assert.equal(isNighttimeForRespawn(3 * 60), true);
    assert.equal(isNighttimeForRespawn(14 * 60), false);
  });

  it('respawns killed/KO/dismembered citizens at night while sparing shop workers and pool drivers', () => {
    assert.equal(shouldNpcRespawnOnNightfall({ state: 'done' }), true);
    assert.equal(shouldNpcRespawnOnNightfall({ state: 'knocked_out' }), true);
    assert.equal(shouldNpcRespawnOnNightfall({ state: 'dismembered' }), true);
    assert.equal(shouldNpcRespawnOnNightfall({ state: 'walking' }), false);
    assert.equal(shouldNpcRespawnOnNightfall({ state: 'done', isShopWorker: true }), false);
    assert.equal(shouldNpcRespawnOnNightfall({ state: 'done', isEjectedDriver: true }), false);
  });
});
