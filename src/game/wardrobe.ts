import { CharacterCustomization, DisguiseId } from '../types/game';

export interface WardrobePreset {
  id: string;
  name: string;
  disguise: DisguiseId;
  description: string;
  customization: CharacterCustomization;
  gameplayPerk: string;
}

export const WARDROBE_PRESETS: WardrobePreset[] = [
  {
    id: 'preset_agent47',
    name: 'Agent 47 Signature',
    disguise: 'disguise-suit',
    description: 'Klassischer italienischer Maßanzug, rote Seidenkrawatte, weißes Hemd.',
    customization: {
      disguise: 'disguise-suit',
      jacketColor: '#18181b',
      pantsColor: '#18181b',
      hairStyle: 'bald',
      hasSunglasses: false,
      hasSurgicalMask: false,
    },
    gameplayPerk: 'Hoher Respekt im Stadtzentrum · Verdächtig im Industriegebiet',
  },
  {
    id: 'preset_cyberpunk',
    name: 'Cyberpunk Nightrunner',
    disguise: 'disguise-civilian',
    description: 'Langer wetterfester Mantel mit Neon-Futter und Cyber-Visor.',
    customization: {
      disguise: 'disguise-civilian',
      jacketColor: '#0f172a',
      pantsColor: '#1e293b',
      hairStyle: 'undercut',
      hasSunglasses: true,
      hasSurgicalMask: false,
    },
    gameplayPerk: 'Perfekt getarnt im Nachtleben & Regen · +10% Schleichtempo',
  },
  {
    id: 'preset_medic',
    name: 'Klinik-Notarzt',
    disguise: 'disguise-doctor',
    description: 'Steriler mintgrüner Chirurgenkittel mit medizinischer Gesichtsmaske.',
    customization: {
      disguise: 'disguise-doctor',
      jacketColor: '#0891b2',
      pantsColor: '#0e7490',
      hairStyle: 'short',
      hasSunglasses: false,
      hasSurgicalMask: true,
    },
    gameplayPerk: 'Freier Zugang zu Kliniken & Seziertischen · Keine Verdachtsmomente bei Verletzten',
  },
  {
    id: 'preset_mechanic',
    name: 'KFZ-Meister Blaumann',
    disguise: 'disguise-mechanic',
    description: 'Robuster Werkstattanzug mit verstärkten Knien und Lederhandschuhen.',
    customization: {
      disguise: 'disguise-mechanic',
      jacketColor: '#b45309',
      pantsColor: '#78350f',
      hairStyle: 'hat',
      hasSunglasses: false,
      hasSurgicalMask: false,
    },
    gameplayPerk: 'Voller Zutritt zu Werkstätten & Tankstellen-Buchten',
  },
  {
    id: 'preset_dock',
    name: 'Hafen-Schichtarbeiter',
    disguise: 'disguise-dockworker',
    description: 'Fluoreszierende Warnweste, Schutzhelm und schwere Stiefel.',
    customization: {
      disguise: 'disguise-dockworker',
      jacketColor: '#ea580c',
      pantsColor: '#1e293b',
      hairStyle: 'hat',
      hasSunglasses: false,
      hasSurgicalMask: false,
    },
    gameplayPerk: 'Uneingeschränkter Zugang zu Hafenpiers, Containern & Kränen',
  },
  {
    id: 'preset_police',
    name: 'Polizeidienst-Uniform',
    disguise: 'disguise-police',
    description: 'Dunkelblaue Schutzweste mit Dienstabzeichen und Funkgerät.',
    customization: {
      disguise: 'disguise-police',
      jacketColor: '#1e3a8a',
      pantsColor: '#172554',
      hairStyle: 'short',
      hasSunglasses: true,
      hasSurgicalMask: false,
    },
    gameplayPerk: 'Tragen offener Waffen gestattet · Vorsicht vor Polizeikollegen (Enforcers)',
  },
];

export function createDefaultCustomization(): CharacterCustomization {
  return {
    disguise: 'disguise-suit',
    jacketColor: '#18181b',
    pantsColor: '#18181b',
    hairStyle: 'bald',
    hasSunglasses: false,
    hasSurgicalMask: false,
  };
}
