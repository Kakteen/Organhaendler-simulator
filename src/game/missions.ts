import { ContractMission, OrganItem, PoliceAlertState } from '../types/game';

export const STATIC_CONTRACTS: ContractMission[] = [
  {
    id: 'contract_01',
    title: 'Dringender Organbedarf: Privatklinik',
    client: 'Dr. Althaus (Privatklinik Oakbridge)',
    description: 'Für einen diskreten Privatpatienten wird dringend eine intakte Niere benötigt. Keine Fragen, prompte Bezahlung.',
    targetDistrict: 'pinehurst',
    rewardCash: 240,
    requiredOrganType: 'organ-kidney',
    requiredOrganCount: 1,
    completed: false,
    stealthBonus: 80,
  },
  {
    id: 'contract_02',
    title: 'Hafen-Schmuggel: Frische Lunge',
    client: 'Vadim (Übersee-Frachter "Orion")',
    description: 'Ein Matrose auf Durchreise braucht vor dem Auslaufen eine intakte Lunge. Schnelle Übergabe am Kai.',
    targetDistrict: 'hafenviertel',
    rewardCash: 280,
    requiredOrganType: 'organ-lung',
    requiredOrganCount: 1,
    completed: false,
    stealthBonus: 100,
  },
  {
    id: 'contract_03',
    title: 'VIP-Auftrag: Das Schatten-Herz',
    client: 'Der Schatten-Konsul',
    description: 'Höchste Diskretion gefordert. Beschaffe ein gesundes Herz. Absolutes Kontaktverbot mit den Behörden.',
    targetDistrict: 'maple_heights',
    rewardCash: 450,
    requiredOrganType: 'organ-heart',
    requiredOrganCount: 1,
    completed: false,
    stealthBonus: 150,
  },
  {
    id: 'contract_04',
    title: 'Großauftrag: Leber & Magen Paket',
    client: 'Syndikat Southbridge',
    description: 'Lieferung einer Leber für ein geheimes Labor im Industriegebiet. Erfordert Vorbereitung.',
    targetDistrict: 'rustmill',
    rewardCash: 320,
    requiredOrganType: 'organ-liver',
    requiredOrganCount: 1,
    completed: false,
    stealthBonus: 90,
  },
];

export function getAvailableContracts(completedContractIds: string[] = []): ContractMission[] {
  return STATIC_CONTRACTS.map((c) => ({
    ...c,
    completed: completedContractIds.includes(c.id),
  }));
}

export function canCompleteContract(
  contract: ContractMission,
  playerOrgans: OrganItem[],
): boolean {
  if (contract.completed) return false;
  if (!contract.requiredOrganType) return true;

  const count = playerOrgans.filter((o) => o.typeId === contract.requiredOrganType).length;
  return count >= (contract.requiredOrganCount ?? 1);
}

export function completeContract(
  contract: ContractMission,
  playerOrgans: OrganItem[],
  police: PoliceAlertState,
): { success: boolean; payout: number; updatedOrgans: OrganItem[]; stealthBonusAwarded: boolean } {
  if (!canCompleteContract(contract, playerOrgans)) {
    return {
      success: false,
      payout: 0,
      updatedOrgans: playerOrgans,
      stealthBonusAwarded: false,
    };
  }

  // Remove the required organs
  const reqCount = contract.requiredOrganCount ?? 1;
  let removed = 0;
  const updatedOrgans = playerOrgans.filter((o) => {
    if (removed < reqCount && o.typeId === contract.requiredOrganType) {
      removed++;
      return false;
    }
    return true;
  });

  const stealthBonusAwarded = police.wantedLevel === 0 && police.suspicionPercent < 30;
  const payout = contract.rewardCash + (stealthBonusAwarded ? contract.stealthBonus : 0);

  return {
    success: true,
    payout,
    updatedOrgans,
    stealthBonusAwarded,
  };
}
