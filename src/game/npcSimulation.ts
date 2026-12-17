import * as THREE from 'three';
import { SpeechBubble, TimeOfDay } from '../types/game';

export interface NpcScheduleSlot {
  startHour: number;
  endHour: number;
  activity: 'work' | 'lunch' | 'leisure' | 'home' | 'night_stroll';
  targetWaypointIndex: number;
  pauseChance: number;
}

export const CASUAL_DIALOGS = [
  'Guten Abend. Kalt heute draußen.',
  'Hast du von den Vorfällen im Hafen gehört?',
  'Ich muss noch vor Mitternacht nach Hause.',
  'Merkwürdige Gestalten treiben sich hier herum.',
  'Die Polizei ist heute besonders wachsam.',
  'Schöner Wagen... gehört der dir?',
  'Im Industriegebiet soll es nachts seltsame Geräusche geben.',
  'Hoffentlich fängt es nicht gleich wieder an zu regnen.',
];

export const PANIC_DIALOGS = [
  'HILFE! Da liegt jemand!',
  'MÖRDER! Ruf die Polizei!',
  'Oh Gott, das ist Blut!',
  'FASS MICH NICHT AN!',
  'Ich habe nichts gesehen, bitte tu mir nichts!',
];

export const SUSPICIOUS_DIALOGS = [
  'Hey! Was trägst du da?!',
  'Bleib stehen! Zeig deine Hände!',
  'Das ist ein Sperrbereich, verschwinde!',
  'Du gehörst hier nicht hin...',
];

export function getScheduledWaypointIndex(
  hour: number,
  totalWaypoints: number,
  npcSeed: number,
): number {
  if (totalWaypoints <= 1) return 0;
  // Rotate targets across 4 daily shifts with per-NPC offset
  const shift = Math.floor((hour + npcSeed * 4) / 6) % 4;
  return (shift * 2) % totalWaypoints;
}

export function createSpeechBubble(
  speakerName: string,
  text: string,
  x: number,
  y: number,
  z: number,
  type: 'dialog' | 'alert' | 'panic' = 'dialog',
): SpeechBubble {
  return {
    id: `sb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    text,
    speakerName,
    x,
    y: y + 2.1, // Float nicely above character head
    z,
    durationSec: type === 'panic' ? 4.5 : 3.5,
    elapsedSec: 0,
    type,
  };
}

export function updateSpeechBubbles(
  bubbles: SpeechBubble[],
  dt: number,
): SpeechBubble[] {
  return bubbles
    .map((b) => ({ ...b, elapsedSec: b.elapsedSec + dt }))
    .filter((b) => b.elapsedSec < b.durationSec);
}
