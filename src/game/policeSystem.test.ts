import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARREST_DURATION_SEC,
  cancelPoliceArrest,
  canOfficerHearGunshot,
  computeArrestPenalty,
  computeDeathPenalty,
  createInitialPoliceRuntimeState,
  getArrestFineForWantedLevel,
  getDesiredChasingPoliceCars,
  getDesiredExtraPoliceCount,
  HOSPITAL_RESPAWN,
  isInsideWaldstueckSafeZone,
  isPointInPoliceSightCone,
  LOW_HEALTH_VIGNETTE_THRESHOLD,
  PLAYER_MAX_HEALTH,
  POLICE_BODY_DESPAWN_SEC,
  POLICE_GUNSHOT_HEARING_RANGE,
  POLICE_MOVING_HIT_CHANCE,
  POLICE_SHOOT_COOLDOWN_SEC,
  POLICE_SHOT_DAMAGE_BODY,
  POLICE_SHOT_DAMAGE_HEAD,
  POLICE_SIGHT_HALF_ANGLE_DEG,
  POLICE_SIGHT_RANGE,
  POLICE_STATION_RESPAWN,
  registerHeardGunshot,
  registerPoliceAttack,
  registerPoliceCall,
  registerPoliceCarTheft,
  registerPoliceKill,
  registerWeaponThreat,
  registerWitnessedBodyCarry,
  registerWitnessedCivilianAttack,
  POLICE_WITNESS_RANGE,
  consumePoliceShotHit,
  POLICE_SHOT_HIT_INTERVAL,
  rollPoliceShotHit,
  stepPoliceEscape,
  WALDSTUECK_ESCAPE_SEC,
} from './policeSystem';

test('police health and damage constants match exact specification', () => {
  assert.equal(PLAYER_MAX_HEALTH, 100);
  assert.equal(POLICE_SHOT_DAMAGE_BODY, 30);
  assert.equal(POLICE_SHOT_DAMAGE_HEAD, 60);
  assert.equal(LOW_HEALTH_VIGNETTE_THRESHOLD, 30);
  assert.equal(POLICE_BODY_DESPAWN_SEC, 60);
  assert.equal(WALDSTUECK_ESCAPE_SEC, 60);
});

test('attacking police sets wanted level to 1 and adds +1 star every 3rd attack up to 5', () => {
  const state = createInitialPoliceRuntimeState();
  // Attacks 1..2 => 1 star
  for (let i = 1; i <= 2; i++) {
    const r = registerPoliceAttack(state, 'marktplatz');
    assert.equal(r.newLevel, 1, `attack ${i} should stay at 1 star`);
    assert.equal(state.wantedDistrict, 'marktplatz');
  }
  // Attack 3 => 2 stars
  assert.equal(registerPoliceAttack(state, 'marktplatz').newLevel, 2);
  // Attack 6 => 3 stars
  for (let i = 4; i <= 5; i++) assert.equal(registerPoliceAttack(state, 'marktplatz').newLevel, 2);
  assert.equal(registerPoliceAttack(state, 'marktplatz').newLevel, 3);
  // Attack 9 => 4 stars
  for (let i = 7; i <= 8; i++) assert.equal(registerPoliceAttack(state, 'marktplatz').newLevel, 3);
  assert.equal(registerPoliceAttack(state, 'marktplatz').newLevel, 4);
  // Attack 12 => 5 stars
  for (let i = 10; i <= 11; i++) assert.equal(registerPoliceAttack(state, 'marktplatz').newLevel, 4);
  assert.equal(registerPoliceAttack(state, 'marktplatz').newLevel, 5);
  // Attack 15 => stays capped at 5 stars
  for (let i = 13; i <= 15; i++) assert.equal(registerPoliceAttack(state, 'marktplatz').newLevel, 5);
});

test('stealing a police car escalates wanted level straight to at least 3 stars', () => {
  const state = createInitialPoliceRuntimeState();
  const res = registerPoliceCarTheft(state, 'marktplatz');
  assert.equal(res.wantedChanged, true);
  assert.equal(res.newLevel, 3);
  assert.equal(state.escapeTimer, WALDSTUECK_ESCAPE_SEC);
  assert.equal(state.wantedDistrict, 'marktplatz');

  // If already at 4 stars, stays at 4 stars
  state.wantedLevel = 4;
  const res4 = registerPoliceCarTheft(state, 'marktplatz');
  assert.equal(res4.wantedChanged, false);
  assert.equal(res4.newLevel, 4);
});

test('arrest fines scale by wanted stars plus 25 per lost organ', () => {
  assert.equal(getArrestFineForWantedLevel(1), 50);
  assert.equal(getArrestFineForWantedLevel(2), 100);
  assert.equal(getArrestFineForWantedLevel(3), 150);
  assert.equal(getArrestFineForWantedLevel(4), 250);
  assert.equal(getArrestFineForWantedLevel(5), 450);

  const p1 = computeArrestPenalty(1, 3, 500);
  assert.equal(p1.baseFine, 50);
  assert.equal(p1.organFine, 75);
  assert.equal(p1.totalFine, 125);
  assert.equal(p1.cashLost, 125);
  assert.equal(p1.remainingCash, 375);
  assert.equal(p1.lostOrgans, 3);

  const p5 = computeArrestPenalty(5, 4, 300);
  assert.equal(p5.baseFine, 450);
  assert.equal(p5.organFine, 100);
  assert.equal(p5.totalFine, 550);
  assert.equal(p5.cashLost, 300);
  assert.equal(p5.remainingCash, 0);
});

test('death penalty loses all organs and all cash', () => {
  const dead = computeDeathPenalty(5, 1200);
  assert.equal(dead.kind, 'dead');
  assert.equal(dead.lostOrgans, 5);
  assert.equal(dead.cashLost, 1200);
  assert.equal(dead.remainingCash, 0);
});

test('escape at 1-2 stars clears wanted level when leaving the wanted district', () => {
  const state = createInitialPoliceRuntimeState();
  registerPoliceAttack(state, 'marktplatz');
  assert.equal(state.wantedLevel, 1);
  assert.equal(stepPoliceEscape(state, 'marktplatz', 1).escaped, false);
  assert.equal(stepPoliceEscape(state, 'pinehurst', 0.1).escaped, true);
  assert.equal(state.wantedLevel, 0);
  assert.equal(state.attackCounter, 0);
});

test('escape at 3-5 stars requires waiting 60 seconds in waldstueck', () => {
  const state = createInitialPoliceRuntimeState();
  state.wantedLevel = 3;
  state.wantedDistrict = 'marktplatz';
  state.escapeTimer = 60;

  assert.equal(stepPoliceEscape(state, 'pinehurst', 10).escaped, false);
  assert.equal(state.inEscapeZone, false);
  assert.equal(state.escapeTimer, 60);

  assert.equal(stepPoliceEscape(state, 'waldstueck', 30).escaped, false);
  assert.equal(state.inEscapeZone, true);
  assert.equal(state.escapeTimer, 30);

  // Leaving waldstueck resets timer
  assert.equal(stepPoliceEscape(state, 'maple_heights', 1).escaped, false);
  assert.equal(state.escapeTimer, 60);

  // Full 60s inside waldstueck clears wanted level
  assert.equal(stepPoliceEscape(state, 'waldstueck', 60).escaped, true);
  assert.equal(state.wantedLevel, 0);
});

test('reinforcement counts double at 3 stars and double again at 5 stars', () => {
  assert.equal(getDesiredExtraPoliceCount(0, 6), 0);
  assert.equal(getDesiredExtraPoliceCount(2, 6), 0);
  assert.equal(getDesiredExtraPoliceCount(3, 6), 6); // 6 base + 6 extra = 12
  assert.equal(getDesiredExtraPoliceCount(4, 6), 6); // 6 base + 6 extra = 12 + police cars
  assert.equal(getDesiredExtraPoliceCount(5, 6), 18); // 6 base + 18 extra = 24 (double 12!)

  assert.equal(getDesiredChasingPoliceCars(3), 0);
  assert.equal(getDesiredChasingPoliceCars(4), 2);
  assert.equal(getDesiredChasingPoliceCars(5), 4);
});

test('respawn locations are placed directly outside police station and hospital', () => {
  assert.equal(POLICE_STATION_RESPAWN.vanZ, -2.0);
  assert.equal(POLICE_STATION_RESPAWN.playerX, -10.0);
  assert.equal(HOSPITAL_RESPAWN.playerZ, -14.4);
  assert.ok(HOSPITAL_RESPAWN.vanX > HOSPITAL_RESPAWN.playerX);
});

test('arrest takes 1 second and cancelPoliceArrest resets progress to 0', () => {
  assert.equal(ARREST_DURATION_SEC, 1.0);
  const state = createInitialPoliceRuntimeState();
  state.wantedLevel = 1;
  state.arrestProgress = 0.72;
  cancelPoliceArrest(state);
  assert.equal(state.arrestProgress, 0);
});

test('killing a police officer escalates wanted level straight to at least 3 stars', () => {
  const state = createInitialPoliceRuntimeState();
  const res = registerPoliceKill(state, 'marktplatz');
  assert.equal(res.wantedChanged, true);
  assert.equal(res.newLevel, 3);
  assert.equal(state.escapeTimer, 60);

  // Killing another cop while already at 4 stars stays at 4
  state.wantedLevel = 4;
  const res4 = registerPoliceKill(state, 'marktplatz');
  assert.equal(res4.wantedChanged, false);
  assert.equal(res4.newLevel, 4);
});

test('police have 5s shooting cooldown and only hit every fourth shot', () => {
  assert.equal(POLICE_SHOOT_COOLDOWN_SEC, 5.0);
  assert.equal(POLICE_SHOT_HIT_INTERVAL, 4);
  assert.equal(POLICE_MOVING_HIT_CHANCE, 0.25);

  const state = createInitialPoliceRuntimeState();
  assert.equal(consumePoliceShotHit(state), false); // 1st shot misses
  assert.equal(consumePoliceShotHit(state), false); // 2nd shot misses
  assert.equal(consumePoliceShotHit(state), false); // 3rd shot misses
  assert.equal(consumePoliceShotHit(state), true); // 4th shot hits
  assert.equal(consumePoliceShotHit(state), false); // 5th shot misses
  assert.equal(consumePoliceShotHit(state), false); // 6th shot misses
  assert.equal(consumePoliceShotHit(state), false); // 7th shot misses
  assert.equal(consumePoliceShotHit(state), true); // 8th shot hits

  // RNG helper also reflects 25% (1 in 4) regardless of movement
  assert.equal(rollPoliceShotHit(false, 0.0), true);
  assert.equal(rollPoliceShotHit(false, 0.24), true);
  assert.equal(rollPoliceShotHit(false, 0.25), false);
  assert.equal(rollPoliceShotHit(true, 0.99), false);
});

test('West-Waldstück is recognized as a police-free safe zone', () => {
  assert.equal(isInsideWaldstueckSafeZone(-124, 72), true);
  assert.equal(isInsideWaldstueckSafeZone(-125.5, 74.8), true);
  assert.equal(isInsideWaldstueckSafeZone(-112, 50), true);

  // Outside districts are not safe zones
  assert.equal(isInsideWaldstueckSafeZone(-10, -14), false);
  assert.equal(isInsideWaldstueckSafeZone(-82, -14), false);
  assert.equal(isInsideWaldstueckSafeZone(0, 0), false);
});

test('witnessed civilian attack grants 2 stars and witnessed body carry grants 3 stars', () => {
  assert.equal(POLICE_WITNESS_RANGE, 15);

  const s1 = createInitialPoliceRuntimeState();
  const civRes = registerWitnessedCivilianAttack(s1, 'marktplatz');
  assert.equal(civRes.wantedChanged, true);
  assert.equal(civRes.newLevel, 2);
  assert.equal(s1.wantedDistrict, 'marktplatz');

  // If already at 3 stars, attacking a civilian does not lower wanted level
  s1.wantedLevel = 3;
  const civResHigh = registerWitnessedCivilianAttack(s1, 'marktplatz');
  assert.equal(civResHigh.wantedChanged, false);
  assert.equal(civResHigh.newLevel, 3);

  const s2 = createInitialPoliceRuntimeState();
  const bodyRes = registerWitnessedBodyCarry(s2, 'pinehurst');
  assert.equal(bodyRes.wantedChanged, true);
  assert.equal(bodyRes.newLevel, 3);
  assert.equal(s2.wantedDistrict, 'pinehurst');
  assert.equal(s2.escapeTimer, WALDSTUECK_ESCAPE_SEC);

  // If already at 4 stars, carrying a body does not lower wanted level
  s2.wantedLevel = 4;
  const bodyResHigh = registerWitnessedBodyCarry(s2, 'pinehurst');
  assert.equal(bodyResHigh.wantedChanged, false);
  assert.equal(bodyResHigh.newLevel, 4);
});

test('aiming threat causes at most 1 star for both civilians and police', () => {
  const s = createInitialPoliceRuntimeState();
  const r1 = registerWeaponThreat(s, 'marktplatz');
  assert.equal(r1.wantedChanged, true);
  assert.equal(r1.newLevel, 1);
  assert.equal(s.attackCounter, 0);

  // Repeated threats never escalate beyond 1 star
  for (let i = 0; i < 10; i++) {
    const ri = registerWeaponThreat(s, 'marktplatz');
    assert.equal(ri.wantedChanged, false);
    assert.equal(ri.newLevel, 1);
    assert.equal(s.attackCounter, 0);
  }

  // Does not lower existing higher wanted levels
  s.wantedLevel = 3;
  const rHigh = registerWeaponThreat(s, 'marktplatz');
  assert.equal(rHigh.wantedChanged, false);
  assert.equal(rHigh.newLevel, 3);
});

test('police see strictly 15m forward within a 90-degree cone (±45° from facing direction)', () => {
  assert.equal(POLICE_SIGHT_RANGE, 15);
  assert.equal(POLICE_SIGHT_HALF_ANGLE_DEG, 45);

  // Officer at origin facing +Z (yaw = 0)
  assert.equal(isPointInPoliceSightCone(0, 0, 0, 0, 15), true); // straight ahead at 15m
  assert.equal(isPointInPoliceSightCone(0, 0, 0, 0, 15.1), false); // beyond 15m
  assert.equal(isPointInPoliceSightCone(0, 0, 0, 10, 10), true); // +45° at ~14.14m
  assert.equal(isPointInPoliceSightCone(0, 0, 0, -10, 10), true); // -45° at ~14.14m
  assert.equal(isPointInPoliceSightCone(0, 0, 0, 10.5, 10), false); // > +45° outside cone
  assert.equal(isPointInPoliceSightCone(0, 0, 0, -10.5, 10), false); // < -45° outside cone
  assert.equal(isPointInPoliceSightCone(0, 0, 0, 3, 0), false); // directly beside (90°)
  assert.equal(isPointInPoliceSightCone(0, 0, 0, 0, -2), false); // directly behind (even close!)

  // Officer facing +X (yaw = Math.PI / 2)
  assert.equal(isPointInPoliceSightCone(0, 0, Math.PI / 2, 12, 0), true);
  assert.equal(isPointInPoliceSightCone(0, 0, Math.PI / 2, 8, 8), true); // 45° inside
  assert.equal(isPointInPoliceSightCone(0, 0, Math.PI / 2, 0, 12), false); // 90° outside
  assert.equal(isPointInPoliceSightCone(0, 0, Math.PI / 2, -1, 0), false); // behind
});

test('police hear unsuppressed gunshots in 360° up to hearing range and grant 1 star', () => {
  assert.equal(POLICE_GUNSHOT_HEARING_RANGE, 55);

  // Unsuppressed shots heard in any direction within 55m
  assert.equal(canOfficerHearGunshot(0, 0, 0, 55, false), true);
  assert.equal(canOfficerHearGunshot(0, 0, 0, -40, false), true); // behind officer
  assert.equal(canOfficerHearGunshot(0, 0, 30, 30, false), true); // diagonal (~42.4m)
  assert.equal(canOfficerHearGunshot(0, 0, 0, 55.1, false), false); // out of range

  // Suppressed shots are never heard even right next to the officer
  assert.equal(canOfficerHearGunshot(0, 0, 0, 0, true), false);
  assert.equal(canOfficerHearGunshot(0, 0, 0, 5, true), false);

  const s = createInitialPoliceRuntimeState();
  const r1 = registerHeardGunshot(s, 'marktplatz');
  assert.equal(r1.wantedChanged, true);
  assert.equal(r1.newLevel, 1);
  assert.equal(s.wantedDistrict, 'marktplatz');
  assert.equal(s.attackCounter, 0);

  // Subsequent heard shots do not escalate beyond 1 star
  const r2 = registerHeardGunshot(s, 'marktplatz');
  assert.equal(r2.wantedChanged, false);
  assert.equal(r2.newLevel, 1);

  // Existing higher wanted level is preserved
  s.wantedLevel = 3;
  const r3 = registerHeardGunshot(s, 'marktplatz');
  assert.equal(r3.wantedChanged, false);
  assert.equal(r3.newLevel, 3);
});

test('civilian phone call to police grants at least 2 wanted stars', () => {
  const s = createInitialPoliceRuntimeState();
  const r1 = registerPoliceCall(s, 'maple_heights');
  assert.equal(r1.wantedChanged, true);
  assert.equal(r1.newLevel, 2);
  assert.equal(s.wantedDistrict, 'maple_heights');

  // Higher wanted level is preserved
  s.wantedLevel = 4;
  const r2 = registerPoliceCall(s, 'maple_heights');
  assert.equal(r2.wantedChanged, false);
  assert.equal(r2.newLevel, 4);
});

