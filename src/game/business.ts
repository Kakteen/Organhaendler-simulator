import { BusinessEmployee, BusinessState, UndergroundProperty } from '../types/game';

export const BUSINESS_PROPERTIES: Record<string, UndergroundProperty> = {
  prop_lab: {
    id: 'prop_lab',
    name: 'Schwarzmarkt-Labor (Kanalisation)',
    type: 'lab',
    district: 'kanalisation',
    price: 0, // Starts owned
    level: 1,
    maxLevel: 3,
    upgradeCost: 350,
    description: 'Dein geheimes Basislabor in den Abwasserkanälen. Verbesserte Seziertische und Instrumente.',
    passiveIncomePerMin: 18,
    organPriceMultiplier: 1.15,
    operatingCostPerMin: 4,
  },
  prop_cold: {
    id: 'prop_cold',
    name: 'Altes Kühlhaus (East Harbor)',
    type: 'cold_storage',
    district: 'hafenviertel',
    price: 480,
    level: 0,
    maxLevel: 3,
    upgradeCost: 450,
    description: 'Industrielle Kühlkammern im Hafen. Hält entnommene Organe frisch und steigert den Verkaufswert um bis zu +35%.',
    passiveIncomePerMin: 38,
    organPriceMultiplier: 1.35,
    operatingCostPerMin: 8,
  },
  prop_clinic: {
    id: 'prop_clinic',
    name: 'Untergrund-Klinik (Southbridge)',
    type: 'clinic',
    district: 'rustmill',
    price: 850,
    level: 0,
    maxLevel: 3,
    upgradeCost: 750,
    description: 'Sterile Privat-Operationssäle für betuchte Kunden. Schaltet Extraktionsprämien für seltene Gewebe frei.',
    passiveIncomePerMin: 65,
    organPriceMultiplier: 1.55,
    operatingCostPerMin: 15,
  },
  prop_smuggle: {
    id: 'prop_smuggle',
    name: 'Schmuggel-Kai (Container-Pier)',
    type: 'dock_smuggle',
    district: 'hafenviertel',
    price: 1350,
    level: 0,
    maxLevel: 2,
    upgradeCost: 1100,
    description: 'Direkter Frachtanschluss an Übersee-Frachter. Schaltet hochdotierte internationale Großaufträge frei.',
    passiveIncomePerMin: 95,
    organPriceMultiplier: 1.75,
    operatingCostPerMin: 22,
  },
  prop_bar: {
    id: 'prop_bar',
    name: 'Lokal "Zum Rostigen Anker"',
    type: 'front_bar',
    district: 'hafenviertel',
    price: 1800,
    level: 0,
    maxLevel: 2,
    upgradeCost: 1400,
    description: 'Tarn-Gastrobetrieb zur Geldwäsche. Generiert saubere Einnahmen und baut Polizei-Fahndung doppelt so schnell ab.',
    passiveIncomePerMin: 125,
    organPriceMultiplier: 1.85,
    operatingCostPerMin: 28,
  },
};

export const BUSINESS_EMPLOYEES: Record<string, BusinessEmployee> = {
  emp_hehler: {
    id: 'emp_hehler',
    name: 'Viktor der Hehler',
    role: 'hehler',
    title: 'Schwarzmarkt-Vermittler',
    description: 'Verhandelt aggressive Preise bei anonymen Zwischenhändlern.',
    hired: false,
    salaryPerMin: 14,
    bonusLabel: '+18% Organ-Verkaufspreise',
  },
  emp_surgeon: {
    id: 'emp_surgeon',
    name: 'Dr. Kinski',
    role: 'wundarzt',
    title: 'Abtrünniger Chirurg',
    description: 'Perfektionierte Schnittführung bei der Organentnahme.',
    hired: false,
    salaryPerMin: 24,
    bonusLabel: '+25% Extraktionserlös & doppelte Organqualität',
  },
  emp_courier: {
    id: 'emp_courier',
    name: 'Milo der Bote',
    role: 'kurier',
    title: 'Nacht-Kurier',
    description: 'Fährt diskrete Lieferungen durch Oakbridge.',
    hired: false,
    salaryPerMin: 12,
    bonusLabel: '+$45/min passive Kurier-Einnahmen',
  },
  emp_informant: {
    id: 'emp_informant',
    name: 'Klara',
    role: 'informant',
    title: 'Polizei-Informantin',
    description: 'Fängt Polizeifunk ab und warnt vor Razzien.',
    hired: false,
    salaryPerMin: 18,
    bonusLabel: '-40% Polizeisuchzeit & VIP-Aufträge',
  },
};

export function createInitialBusinessState(): BusinessState {
  return {
    ownedProperties: ['prop_lab'],
    propertyLevels: { prop_lab: 1 },
    hiredEmployees: [],
    totalEarnings: 0,
  };
}

export function getOrganPriceMultiplier(state: BusinessState): number {
  let mult = 1.0;
  for (const propId of state.ownedProperties) {
    const p = BUSINESS_PROPERTIES[propId];
    if (p) {
      const lvl = state.propertyLevels[propId] ?? 1;
      mult *= 1 + (p.organPriceMultiplier - 1) * (lvl * 0.75);
    }
  }
  if (state.hiredEmployees.includes('emp_hehler')) mult *= 1.18;
  if (state.hiredEmployees.includes('emp_surgeon')) mult *= 1.25;
  return Math.min(2.8, mult);
}

export function calculateBusinessTick(
  state: BusinessState,
  dtMinutes: number,
): { netCashDelta: number; passiveIncome: number; salaries: number } {
  let passiveIncome = 0;
  let operatingCosts = 0;

  for (const propId of state.ownedProperties) {
    const p = BUSINESS_PROPERTIES[propId];
    if (p) {
      const lvl = state.propertyLevels[propId] ?? 1;
      passiveIncome += p.passiveIncomePerMin * lvl * dtMinutes;
      operatingCosts += p.operatingCostPerMin * lvl * dtMinutes;
    }
  }

  if (state.hiredEmployees.includes('emp_courier')) {
    passiveIncome += 45 * dtMinutes;
  }

  let salaries = 0;
  for (const empId of state.hiredEmployees) {
    const emp = BUSINESS_EMPLOYEES[empId];
    if (emp) salaries += emp.salaryPerMin * dtMinutes;
  }

  const netCashDelta = Math.floor(passiveIncome - operatingCosts - salaries);
  if (netCashDelta > 0) {
    state.totalEarnings += netCashDelta;
  }
  return { netCashDelta, passiveIncome, salaries };
}

export function buyProperty(
  state: BusinessState,
  propId: string,
  playerCash: number,
): { success: boolean; newCash: number; message: string } {
  const prop = BUSINESS_PROPERTIES[propId];
  if (!prop) return { success: false, newCash: playerCash, message: 'Objekt existiert nicht' };
  if (state.ownedProperties.includes(propId)) {
    return { success: false, newCash: playerCash, message: 'Objekt bereits im Besitz' };
  }
  if (playerCash < prop.price) {
    return {
      success: false,
      newCash: playerCash,
      message: `Nicht genug Geld ($${playerCash} / $${prop.price})`,
    };
  }

  state.ownedProperties.push(propId);
  state.propertyLevels[propId] = 1;
  return {
    success: true,
    newCash: playerCash - prop.price,
    message: `${prop.name} erworben!`,
  };
}

export function upgradeProperty(
  state: BusinessState,
  propId: string,
  playerCash: number,
): { success: boolean; newCash: number; message: string } {
  const prop = BUSINESS_PROPERTIES[propId];
  if (!prop || !state.ownedProperties.includes(propId)) {
    return { success: false, newCash: playerCash, message: 'Objekt gehört dir nicht' };
  }
  const curLvl = state.propertyLevels[propId] ?? 1;
  if (curLvl >= prop.maxLevel) {
    return { success: false, newCash: playerCash, message: 'Maximale Ausbaustufe erreicht' };
  }
  const cost = Math.floor(prop.upgradeCost * curLvl);
  if (playerCash < cost) {
    return {
      success: false,
      newCash: playerCash,
      message: `Nicht genug Geld für Ausbau ($${playerCash} / $${cost})`,
    };
  }

  state.propertyLevels[propId] = curLvl + 1;
  return {
    success: true,
    newCash: playerCash - cost,
    message: `${prop.name} auf Stufe ${curLvl + 1} ausgebaut!`,
  };
}

export function hireEmployee(
  state: BusinessState,
  empId: string,
  playerCash: number,
): { success: boolean; newCash: number; message: string } {
  const emp = BUSINESS_EMPLOYEES[empId];
  if (!emp) return { success: false, newCash: playerCash, message: 'Mitarbeiter existiert nicht' };
  if (state.hiredEmployees.includes(empId)) {
    return { success: false, newCash: playerCash, message: 'Bereits angestellt' };
  }
  const hiringFee = emp.salaryPerMin * 15;
  if (playerCash < hiringFee) {
    return {
      success: false,
      newCash: playerCash,
      message: `Einstellungsprämie nicht gedeckt ($${playerCash} / $${hiringFee})`,
    };
  }

  state.hiredEmployees.push(empId);
  return {
    success: true,
    newCash: playerCash - hiringFee,
    message: `${emp.name} (${emp.title}) eingestellt!`,
  };
}
