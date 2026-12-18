import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateWetness,
  createInitialClockState,
  formatClockTime,
  getLightingForClock,
  getTimeOfDay,
  getWeatherVisibilityFactor,
  stepAutoWeather,
  stepWorldClock,
} from './weather';
import {
  changeDisguise,
  createInitialPoliceAlertState,
  DISGUISES,
  updateSuspicionAndAlerts,
} from './stealth';
import {
  BUSINESS_PROPERTIES,
  buyProperty,
  calculateBusinessTick,
  createInitialBusinessState,
  getOrganPriceMultiplier,
  hireEmployee,
  upgradeProperty,
} from './business';
import {
  canCompleteContract,
  completeContract,
  getAvailableContracts,
} from './missions';
import { OrganItem } from '../types/game';

test('weather and 24h clock: time transitions, lighting curves, auto weather, and rain wetness', () => {
  assert.equal(formatClockTime(0), '00:00');
  assert.equal(formatClockTime(390), '06:30');
  assert.equal(formatClockTime(1305), '21:45');

  assert.equal(getTimeOfDay(360), 'sunrise'); // 06:00
  assert.equal(getTimeOfDay(600), 'morning'); // 10:00
  assert.equal(getTimeOfDay(800), 'afternoon'); // 13:20
  assert.equal(getTimeOfDay(1140), 'sunset'); // 19:00
  assert.equal(getTimeOfDay(1350), 'night'); // 22:30
  assert.equal(getTimeOfDay(180), 'late_night'); // 03:00

  // Wetness increases in rain
  const wet1 = calculateWetness(0, 'rain', 1.0);
  assert.ok(wet1 > 0, 'Wetness should increase when raining');

  // Wetness dries out in clear weather
  const dry1 = calculateWetness(0.8, 'clear', 1.0);
  assert.ok(dry1 < 0.8, 'Wetness should evaporate when clear');

  const clock = createInitialClockState();
  assert.equal(clock.weather, 'clear');
  assert.equal(clock.timeOfDay, 'afternoon');
  const prevMin = clock.timeMinutes;
  stepWorldClock(clock, 5.0);
  assert.ok(clock.timeMinutes > prevMin, 'Clock minutes should advance with dt');

  // Day vs night lighting & streetlamp behavior
  const dayLight = getLightingForClock({ ...clock, timeMinutes: 840, timeOfDay: 'afternoon', weather: 'clear' });
  const nightLight = getLightingForClock({ ...clock, timeMinutes: 1350, timeOfDay: 'night', weather: 'clear' });
  assert.equal(dayLight.streetLampsOn, false);
  assert.equal(nightLight.streetLampsOn, true);
  assert.ok(dayLight.sunIntensity > nightLight.sunIntensity);

  // Storm lightning boosts sun intensity transiently
  const stormFlash = getLightingForClock({ ...clock, timeMinutes: 1350, timeOfDay: 'night', weather: 'storm' }, 0.14);
  assert.ok(stormFlash.sunIntensity > nightLight.sunIntensity * 3);

  // Auto weather transitions cleanly when timer expires
  const autoState = { weather: 'clear' as const, changeTimerSec: 0.5 };
  assert.equal(stepAutoWeather(autoState, 'afternoon', 0.2, 0.5), false);
  assert.equal(stepAutoWeather(autoState, 'afternoon', 0.5, 0.5), true);
  assert.equal(autoState.weather, 'cloudy');

  // Fog & night reduce visibility factor
  assert.equal(getWeatherVisibilityFactor({ weather: 'clear', timeOfDay: 'afternoon' }), 1);
  assert.ok(getWeatherVisibilityFactor({ weather: 'fog', timeOfDay: 'night' }) < 0.6);
});

test('stealth & disguise system: trespassing detection and suspicion mechanics', () => {
  const suit = DISGUISES['disguise-suit'];
  assert.equal(suit.isTrespassingIn('marktplatz', false), false);
  assert.equal(suit.isTrespassingIn('hafenviertel', false), true);

  const dock = DISGUISES['disguise-dockworker'];
  assert.equal(dock.isTrespassingIn('hafenviertel', false), false);
  assert.equal(dock.isTrespassingIn('pinehurst', false), true);

  const police = DISGUISES['disguise-police'];
  assert.equal(police.canCarryOpenWeapons, true);
  assert.equal(police.isTrespassingIn('hafenviertel', false), false);

  const alertState = createInitialPoliceAlertState();
  assert.equal(alertState.wantedLevel, 0);

  // Carrying body in public raises suspicion
  const res = updateSuspicionAndAlerts(
    alertState,
    {
      currentDisguise: 'disguise-suit',
      currentDistrict: 'marktplatz',
      isUnderground: false,
      carryingBody: true,
      weaponDrawn: false,
      isAiming: false,
      enforcerDistance: 10,
      nearestCivilianDistance: 8,
      witnessCount: 1,
      inVehicle: false,
    },
    2.0,
  );
  assert.ok(alertState.suspicionPercent > 0, 'Carrying body should raise suspicion');

  // Changing disguise sheds suspicion
  changeDisguise(alertState, 'disguise-civilian', true);
  assert.equal(alertState.suspicionPercent, 0, 'Changing disguise undercover resets suspicion');
});

test('expandable underground business: properties, upgrades, staff and passive yield', () => {
  const biz = createInitialBusinessState();
  assert.deepEqual(biz.ownedProperties, ['prop_lab']);

  // Initial organ price multiplier
  const baseMult = getOrganPriceMultiplier(biz);
  assert.ok(baseMult >= 1.0);

  // Buy Cold Storage
  const buyRes = buyProperty(biz, 'prop_cold', 600);
  assert.equal(buyRes.success, true);
  assert.equal(buyRes.newCash, 120);
  assert.ok(biz.ownedProperties.includes('prop_cold'));

  // Multiplier increases with properties
  const multWithCold = getOrganPriceMultiplier(biz);
  assert.ok(multWithCold > baseMult, 'Organ multiplier should increase with cold storage');

  // Upgrade property
  const upRes = upgradeProperty(biz, 'prop_cold', 500);
  assert.equal(upRes.success, true);
  assert.equal(biz.propertyLevels['prop_cold'], 2);

  // Hire employee
  const hireRes = hireEmployee(biz, 'emp_hehler', 300);
  assert.equal(hireRes.success, true);
  assert.ok(biz.hiredEmployees.includes('emp_hehler'));

  // Passive profit tick
  const tickRes = calculateBusinessTick(biz, 1.0);
  assert.ok(tickRes.passiveIncome > 0, 'Business should generate passive income');
});

test('missions and contracts: requirement validation, payouts and stealth bonuses', () => {
  const contracts = getAvailableContracts([]);
  assert.ok(contracts.length >= 4);

  const c1 = contracts[0]; // Needs 1 kidney
  const emptyOrgans: OrganItem[] = [];
  assert.equal(canCompleteContract(c1, emptyOrgans), false);

  const testOrgans: OrganItem[] = [
    { uid: 'org_1', typeId: 'organ-kidney', name: 'Niere', value: 85 },
    { uid: 'org_2', typeId: 'organ-liver', name: 'Leber', value: 95 },
  ];
  assert.equal(canCompleteContract(c1, testOrgans), true);

  const alertState = createInitialPoliceAlertState();
  const compRes = completeContract(c1, testOrgans, alertState);
  assert.equal(compRes.success, true);
  assert.equal(compRes.stealthBonusAwarded, true);
  assert.equal(compRes.payout, c1.rewardCash + c1.stealthBonus);
  assert.equal(compRes.updatedOrgans.length, 1);
  assert.equal(compRes.updatedOrgans[0].typeId, 'organ-liver');
});
