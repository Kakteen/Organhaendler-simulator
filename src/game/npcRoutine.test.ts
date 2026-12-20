import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNpcSchedule,
  computeDriverDoorSpot,
  computePassengerDoorSpot,
  getHouseDoorSpot,
  getNpcRoutineLabel,
  getNpcRoutinePhase,
  getRoutineTargetPos,
  isNpcIndoors,
  resolveVehicleStealAction,
  summarizeNpcRoutines,
} from './npcRoutine';

describe('NPC daily routines', () => {
  it('progresses cleanly through a full 24h cycle', () => {
    assert.equal(getNpcRoutinePhase(2 * 60), 'sleeping'); // 02:00
    assert.equal(getNpcRoutinePhase(6 * 60 + 29), 'sleeping'); // 06:29
    assert.equal(getNpcRoutinePhase(7 * 60), 'commute_to_work'); // 07:00
    assert.equal(getNpcRoutinePhase(9 * 60 + 30), 'working'); // 09:30
    assert.equal(getNpcRoutinePhase(12 * 60 + 30), 'lunch'); // 12:30
    assert.equal(getNpcRoutinePhase(15 * 60), 'working'); // 15:00
    assert.equal(getNpcRoutinePhase(18 * 60 + 30), 'evening'); // 18:30
    assert.equal(getNpcRoutinePhase(21 * 60 + 30), 'commute_home'); // 21:30
    assert.equal(getNpcRoutinePhase(23 * 60), 'sleeping'); // 23:00
  });

  it('staggers schedules with offsetMinutes and wraps midnight correctly', () => {
    // At 06:40, someone with +20m offset is still sleeping
    assert.equal(getNpcRoutinePhase(6 * 60 + 40, 20), 'sleeping');
    // At 06:40, someone with -15m offset is already commuting
    assert.equal(getNpcRoutinePhase(6 * 60 + 40, -15), 'commute_to_work');
    // Midnight wraparound
    assert.equal(getNpcRoutinePhase(0, 0), 'sleeping');
    assert.equal(getNpcRoutinePhase(1440 + 12 * 60 + 15, 0), 'lunch');
  });

  it('keeps shift workers active while regular residents sleep indoors', () => {
    assert.equal(isNpcIndoors('sleeping', false), true);
    assert.equal(isNpcIndoors('sleeping', true), false);
    assert.equal(isNpcIndoors('working', false), false);
    assert.equal(isNpcIndoors('commute_to_work', false), false);
  });

  it('assigns deterministic Oakbridge homes, workplaces, and German labels', () => {
    const sched = buildNpcSchedule(0, 'marktplatz', -11, 10, false);
    assert.ok(sched.home.houseIndex >= 0);
    assert.equal(typeof sched.workPos[0], 'number');
    assert.equal(typeof sched.lunchPos[0], 'number');
    assert.equal(typeof sched.eveningPos[0], 'number');
    assert.deepEqual(getRoutineTargetPos(sched, 'sleeping'), [
      sched.home.doorX,
      sched.home.doorZ,
    ]);
    assert.deepEqual(getRoutineTargetPos(sched, 'working'), sched.workPos);
    assert.ok(getNpcRoutineLabel('sleeping').includes('Schläft'));
    assert.ok(getNpcRoutineLabel('commute_to_work').includes('Arbeit'));

    const door = getHouseDoorSpot(0);
    assert.ok(Math.hypot(door.doorX - door.x, door.doorZ - door.z) > 4);
  });

  it('summarizes active, commuting, and sleeping residents accurately', () => {
    const summary = summarizeNpcRoutines([
      { phase: 'sleeping', isShiftWorker: false, alive: true },
      { phase: 'sleeping', isShiftWorker: true, alive: true },
      { phase: 'commute_to_work', isShiftWorker: false, alive: true },
      { phase: 'working', isShiftWorker: false, alive: true },
      { phase: 'working', isShiftWorker: false, alive: false },
    ]);
    assert.deepEqual(summary, { active: 3, commuting: 1, sleeping: 1 });
  });
});

describe('GTA parked-car theft and carjacking helpers', () => {
  it('allows stealing parked cars within 3.3m', () => {
    assert.equal(
      resolveVehicleStealAction({ isParked: true, hasDriver: false, distanceMeters: 2.5, vehicleSpeedAbs: 0 }),
      'enter_parked',
    );
    assert.equal(
      resolveVehicleStealAction({ isParked: true, hasDriver: false, distanceMeters: 4.1, vehicleSpeedAbs: 0 }),
      'none',
    );
  });

  it('allows pulling drivers out of stopped or cruising traffic cars', () => {
    assert.equal(
      resolveVehicleStealAction({ isParked: false, hasDriver: true, distanceMeters: 3.6, vehicleSpeedAbs: 1.5 }),
      'carjack_driver',
    );
    assert.equal(
      resolveVehicleStealAction({ isParked: false, hasDriver: true, distanceMeters: 3.2, vehicleSpeedAbs: 5.5 }),
      'carjack_driver',
    );
    assert.equal(
      resolveVehicleStealAction({ isParked: false, hasDriver: true, distanceMeters: 3.2, vehicleSpeedAbs: 11.0 }),
      'none',
    );
  });

  it('computes orthogonal driver and passenger door spots', () => {
    const driver = computeDriverDoorSpot(10, 20, 0, 1.7);
    const passenger = computePassengerDoorSpot(10, 20, 0, 1.7);
    assert.ok(Math.abs(driver.x - 11.7) < 0.01);
    assert.ok(Math.abs(driver.z - 20) < 0.01);
    assert.ok(Math.abs(passenger.x - 8.3) < 0.01);
    assert.ok(Math.abs(passenger.z - 20) < 0.01);
    assert.ok(Math.hypot(driver.ejectDirX, driver.ejectDirZ) > 0.99);
  });
});
