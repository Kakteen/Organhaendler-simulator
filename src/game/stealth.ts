import { DisguiseId, DisguiseInfo, DistrictId, PoliceAlertState } from '../types/game';

export const DISGUISES: Record<DisguiseId, DisguiseInfo> = {
  'disguise-suit': {
    id: 'disguise-suit',
    name: 'Agent 47 Signature Suit',
    category: 'suit',
    description: 'Eleganter schwarzer Maßanzug mit roter Krawatte. Höchste Klasse, aber fällt in Arbeiterzonen auf.',
    allowedDistricts: ['marktplatz', 'pinehurst', 'waldstueck'],
    isTrespassingIn: (district, underground) => {
      if (underground) return false;
      return district === 'hafenviertel' || district === 'rustmill';
    },
    canCarryOpenWeapons: false,
    colorHex: 0x18181b,
  },
  'disguise-civilian': {
    id: 'disguise-civilian',
    name: 'Zivilkleidung',
    category: 'civilian',
    description: 'Unauffällige Jeans und Kapuzenjacke. Perfekt um in Menschenmengen unterzutauchen.',
    allowedDistricts: ['marktplatz', 'pinehurst', 'waldstueck', 'maple_heights'],
    isTrespassingIn: (district, underground) => {
      if (underground) return false;
      return district === 'hafenviertel';
    },
    canCarryOpenWeapons: false,
    colorHex: 0x2563eb,
  },
  'disguise-doctor': {
    id: 'disguise-doctor',
    name: 'Sanitäter / Notarzt',
    category: 'service',
    description: 'Medizinischer Notfallkittel mit Ausweis. Gewährt Zugang zu Unfallstellen, Leichenhallen und Kliniken.',
    allowedDistricts: ['marktplatz', 'pinehurst', 'maple_heights', 'waldstueck'],
    isTrespassingIn: (district) => district === 'hafenviertel',
    canCarryOpenWeapons: false,
    colorHex: 0x06b6d4,
  },
  'disguise-mechanic': {
    id: 'disguise-mechanic',
    name: 'KFZ-Mechaniker',
    category: 'service',
    description: 'Robuster Werkstatt-Blaumann mit Werkzeuggürtel. Voller Zugang zur KFZ-Werkstatt und Tankstellen.',
    allowedDistricts: ['rustmill', 'hafenviertel', 'marktplatz'],
    isTrespassingIn: (district) => district === 'pinehurst',
    canCarryOpenWeapons: false,
    colorHex: 0xd97706,
  },
  'disguise-dockworker': {
    id: 'disguise-dockworker',
    name: 'Hafenarbeiter',
    category: 'service',
    description: 'Orange Warnweste mit Schutzhelm. Freier Zugang zu East Harbor, Schiffscontainer-Elevator und Kränen.',
    allowedDistricts: ['hafenviertel', 'rustmill'],
    isTrespassingIn: (district) => district === 'pinehurst' || district === 'maple_heights',
    canCarryOpenWeapons: false,
    colorHex: 0xf97316,
  },
  'disguise-police': {
    id: 'disguise-police',
    name: 'Polizei-Uniform',
    category: 'authority',
    description: 'Dunkelblaue Uniform mit Dienstmarke. Erlaubt offenes Tragen von Dienstwaffen, aber Polizeikollegen (Enforcers) schöpfen bei Fehlverhalten Verdacht!',
    allowedDistricts: [
      'marktplatz',
      'pinehurst',
      'hafenviertel',
      'maple_heights',
      'rustmill',
      'waldstueck',
    ],
    isTrespassingIn: () => false,
    canCarryOpenWeapons: true,
    colorHex: 0x1e3a8a,
  },
};

export function createInitialPoliceAlertState(): PoliceAlertState {
  return {
    wantedLevel: 0,
    suspicionPercent: 0,
    isTrespassing: false,
    isEnforcerNear: false,
    searchTimer: 0,
    witnessCount: 0,
    statusLabel: 'Normal',
  };
}

export interface SuspicionInput {
  currentDisguise: DisguiseId;
  currentDistrict: DistrictId;
  isUnderground: boolean;
  carryingBody: boolean;
  weaponDrawn: boolean;
  isAiming: boolean;
  enforcerDistance: number; // infinity if none near
  nearestCivilianDistance: number;
  witnessCount: number;
  inVehicle: boolean;
}

export function updateSuspicionAndAlerts(
  state: PoliceAlertState,
  input: SuspicionInput,
  dt: number,
): { statusChanged: boolean; sirenShouldPlay: boolean; toastPrompt?: string } {
  let rateOfSuspicionChange = 0;
  const disguise = DISGUISES[input.currentDisguise] ?? DISGUISES['disguise-suit'];

  // Check trespassing
  const isTrespassing = disguise.isTrespassingIn(input.currentDistrict, input.isUnderground);
  state.isTrespassing = isTrespassing;

  // 1. Carrying body in public (extreme suspicion)
  if (input.carryingBody && !input.isUnderground) {
    if (input.nearestCivilianDistance < 22 || input.enforcerDistance < 26) {
      rateOfSuspicionChange += 45; // 0% to 100% in ~2.2 seconds!
    } else {
      rateOfSuspicionChange += 18;
    }
  }

  // 2. Open weapon / aiming in public
  if ((input.weaponDrawn || input.isAiming) && !input.inVehicle && !input.isUnderground) {
    if (!disguise.canCarryOpenWeapons) {
      rateOfSuspicionChange += input.isAiming ? 38 : 22;
    }
  }

  // 3. Trespassing without disguise
  if (isTrespassing && !input.inVehicle && !input.isUnderground) {
    rateOfSuspicionChange += input.nearestCivilianDistance < 18 ? 20 : 10;
  }

  // 4. Police Enforcer scrutiny (detecting fake police / suspicious demeanor)
  const isEnforcerNear = input.enforcerDistance < 6.5;
  state.isEnforcerNear = isEnforcerNear;
  if (isEnforcerNear && !input.inVehicle && !input.isUnderground) {
    rateOfSuspicionChange += 28;
  }

  // 5. Active witnesses reporting crimes
  if (input.witnessCount > 0) {
    rateOfSuspicionChange += input.witnessCount * 12;
  }

  let toastPrompt: string | undefined;
  let statusChanged = false;

  if (rateOfSuspicionChange > 0) {
    state.suspicionPercent = Math.min(100, state.suspicionPercent + rateOfSuspicionChange * dt);
    if (state.suspicionPercent >= 100) {
      state.suspicionPercent = 40;
      if (state.wantedLevel < 5) {
        state.wantedLevel += 1;
        state.searchTimer = 35 + state.wantedLevel * 15;
        statusChanged = true;
        toastPrompt = `ALARM: Fahndungsstufe ${state.wantedLevel} erreicht!`;
      }
    }
  } else {
    // Decay suspicion when walking normally
    state.suspicionPercent = Math.max(0, state.suspicionPercent - 12 * dt);
  }

  // Wanted level cooldown when out of sight
  if (state.wantedLevel > 0) {
    if (input.isUnderground || (input.enforcerDistance > 24 && input.nearestCivilianDistance > 20)) {
      state.searchTimer = Math.max(0, state.searchTimer - dt);
      if (state.searchTimer <= 0) {
        state.wantedLevel = Math.max(0, state.wantedLevel - 1);
        state.searchTimer = state.wantedLevel > 0 ? 25 : 0;
        statusChanged = true;
        toastPrompt =
          state.wantedLevel === 0
            ? 'Entkommen: Polizei hat die Suche eingestellt.'
            : `Fahndung lässt nach: Stufe ${state.wantedLevel}`;
      }
    } else {
      // Refresh search timer if police spot player during search
      state.searchTimer = Math.max(state.searchTimer, 20);
    }
  }

  // Set readable status label
  if (state.wantedLevel >= 4) {
    state.statusLabel = 'SEK-Großeinsatz';
  } else if (state.wantedLevel === 3) {
    state.statusLabel = 'Fahndung Aktiv';
  } else if (state.wantedLevel === 2) {
    state.statusLabel = 'Polizei Alarmiert';
  } else if (state.wantedLevel === 1) {
    state.statusLabel = 'Verdacht';
  } else if (state.isTrespassing) {
    state.statusLabel = 'Sperrgebiet';
  } else if (state.suspicionPercent > 20) {
    state.statusLabel = 'Auffällig';
  } else {
    state.statusLabel = 'Unauffällig';
  }

  const sirenShouldPlay = state.wantedLevel >= 2 && !input.isUnderground;
  return { statusChanged, sirenShouldPlay, toastPrompt };
}

/**
 * Switching disguise immediately sheds suspicion if not in direct view of police.
 */
export function changeDisguise(
  state: PoliceAlertState,
  newDisguise: DisguiseId,
  isUndergroundOrInsideVan: boolean,
): boolean {
  if (isUndergroundOrInsideVan || state.wantedLevel <= 1) {
    state.suspicionPercent = 0;
    if (state.wantedLevel <= 2) {
      state.wantedLevel = 0;
      state.searchTimer = 0;
    }
    return true;
  }
  return false;
}
