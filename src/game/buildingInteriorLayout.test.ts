import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDING_INTERIOR_Y,
  BUILDING_SECOND_FLOOR_OFFSET_Y,
  buildTemplateInteriorColliders,
  filterInteriorCollidersAtY,
  getInteriorCeilingHeight,
  getInteriorFloorOffsetAt,
  isMultiStoryTemplate,
} from './buildingInteriorLayout';
import type { BuildingInteriorTemplate } from './buildingDoors';
import type { AABB } from '../types/game';

function hitsCollider(colliders: readonly AABB[], x: number, z: number, playerY: number, r = 0.34): boolean {
  const active = filterInteriorCollidersAtY(colliders, playerY);
  return active.some((c) => x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ);
}

test('multi-story buildings have 2 floors while cafe and cabin remain single-story', () => {
  const multi: BuildingInteriorTemplate[] = ['home', 'police', 'civic', 'shop', 'motel', 'clinic'];
  const single: BuildingInteriorTemplate[] = ['cafe', 'cabin'];

  for (const t of multi) {
    assert.equal(isMultiStoryTemplate(t), true);
    assert.ok(getInteriorCeilingHeight(t) >= 6.4);
  }
  for (const t of single) {
    assert.equal(isMultiStoryTemplate(t), false);
    assert.ok(getInteriorCeilingHeight(t) < 4.5);
  }
});

test('stair corridor smoothly climbs from ground floor (0m) to second floor (3.2m) and back', () => {
  assert.equal(getInteriorFloorOffsetAt('home', 4.9, 3.0, 0), 0);
  assert.equal(getInteriorFloorOffsetAt('home', 4.9, 2.6, 0), 0);
  const mid = getInteriorFloorOffsetAt('home', 4.9, 0.2, 0.5);
  assert.ok(mid > 1.5 && mid < 1.7, `Expected ~1.6 at midpoint, got ${mid}`);
  assert.equal(getInteriorFloorOffsetAt('home', 4.9, -2.2, 3.0), BUILDING_SECOND_FLOOR_OFFSET_Y);
  assert.equal(getInteriorFloorOffsetAt('home', 2.0, -3.0, 3.2), BUILDING_SECOND_FLOOR_OFFSET_Y);
  assert.equal(getInteriorFloorOffsetAt('home', 2.0, -3.0, 0.0), 0);
  // Single-story buildings never elevate onto a second floor
  assert.equal(getInteriorFloorOffsetAt('cafe', 4.9, -2.2, 0), 0);
});

test('player has an unobstructed walkable path from spawn up the stairs to upper floor in every multi-story building', () => {
  const multi: BuildingInteriorTemplate[] = ['home', 'police', 'civic', 'shop', 'motel', 'clinic'];

  for (const template of multi) {
    const colliders = buildTemplateInteriorColliders(template);
    const waypoints: Array<[number, number]> = [
      [0.0, 3.65], // Ground floor spawn inside door
      [2.8, 3.65], // Walk East toward stairs foyer
      [4.9, 3.65], // Approach foot of stairs
      [4.9, 2.6],  // Bottom of stairs
      [4.9, 1.2],  // Lower-mid stair
      [4.9, 0.0],  // Mid stair
      [4.9, -1.2], // Upper-mid stair
      [4.9, -2.2], // Top of stairs
      [4.9, -3.4], // Top landing
      [2.6, -3.4], // Walk West onto upper floor gallery
    ];

    let offsetY = 0;
    for (const [wx, wz] of waypoints) {
      offsetY = getInteriorFloorOffsetAt(template, wx, wz, offsetY);
      const worldY = BUILDING_INTERIOR_Y + offsetY;
      assert.equal(
        hitsCollider(colliders, wx, wz, worldY),
        false,
        `${template} blocked along stair path at (${wx}, ${wz}, offY=${offsetY.toFixed(2)})`,
      );
    }
    assert.equal(offsetY, BUILDING_SECOND_FLOOR_OFFSET_Y);

    // Also verify stairwell guardrail blocks walking off the upper gallery edge into the stairwell void
    assert.equal(
      hitsCollider(colliders, 3.8, 0.5, BUILDING_INTERIOR_Y + BUILDING_SECOND_FLOOR_OFFSET_Y),
      true,
      `${template} upper stairwell balustrade should block falling off edge`,
    );
  }
});

test('home upper-floor loot dresser is reachable without clipping walls', () => {
  const colliders = buildTemplateInteriorColliders('home');
  const upperY = BUILDING_INTERIOR_Y + BUILDING_SECOND_FLOOR_OFFSET_Y;
  // Walkable spot right in front of upper-floor bedroom dresser (-2.25, -4.45)
  assert.equal(hitsCollider(colliders, -2.25, -3.2, upperY), false);
});
