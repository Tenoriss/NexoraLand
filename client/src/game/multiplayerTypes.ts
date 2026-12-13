import { CharacterConfig } from '../lib/api';
import { EmoteId } from '../game/CharacterModel';

export const MAX_ROOM_PLAYERS = 7;

export interface RemotePlayerState {
  id: string;
  name: string;
  school: string | null;
  config: CharacterConfig;
  x: number;
  y: number;
  z: number;
  rotY: number;
  moving: boolean;
  running: boolean;
  emote: EmoteId | null;
  chat?: string;
  chatUntil?: number;
  isBot?: boolean;
  eventScore?: number;
}

export interface OrbItem {
  id: string;
  x: number;
  z: number;
  value: number;
  gold: boolean;
  collectedBy?: string | null;
}

export interface ZoneQuizQuestion {
  question: string;
  options: [string, string, string, string];
  answer: number;
}

export type RoomEventKind = 'orb-rush' | 'zone-quiz';

export interface RoomEventState {
  id: string;
  kind: RoomEventKind;
  phase: 'active' | 'reveal' | 'finished';
  startedAt: number;
  endsAt: number;
  orbs?: OrbItem[];
  round?: number;
  totalRounds?: number;
  question?: ZoneQuizQuestion;
  scores: Record<string, { name: string; score: number; isBot?: boolean }>;
  winnerText?: string;
}

export const QUICK_CHAT_OPTIONS = [
  'Halo semua! 👋',
  'Ayo ke Zona Siber!',
  'Gas Event bareng!',
  'Mantap! 🔥',
] as const;
