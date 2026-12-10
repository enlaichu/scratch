import AsyncStorage from '@react-native-async-storage/async-storage';

import { clampPitch, DEFAULT_PITCH_HZ } from '../audio/pitch';
import { normalizeSegments, Segment } from '../morse/sequence';
import { clampWpm, DEFAULT_WPM } from '../morse/timing';

export type LightMode = 'off' | 'screen' | 'torch';

export interface Settings {
  wpm: number;
  pitchHz: number;
  sound: boolean;
  haptics: boolean;
  light: LightMode;
}

export const DEFAULT_SETTINGS: Settings = {
  wpm: DEFAULT_WPM,
  pitchHz: DEFAULT_PITCH_HZ,
  sound: true,
  haptics: true,
  light: 'off',
};

const SETTINGS_KEY = 'morse-trainer/settings/v1';
const RECORDING_KEY = 'morse-trainer/recording/v1';

/** Accepts anything read from storage and returns settings that are safe to use. */
export function sanitizeSettings(input: unknown): Settings {
  if (typeof input !== 'object' || input === null) return DEFAULT_SETTINGS;
  const raw = input as Record<string, unknown>;
  const light: LightMode =
    raw.light === 'screen' || raw.light === 'torch' ? raw.light : DEFAULT_SETTINGS.light;
  return {
    wpm: typeof raw.wpm === 'number' ? clampWpm(raw.wpm) : DEFAULT_SETTINGS.wpm,
    pitchHz: typeof raw.pitchHz === 'number' ? clampPitch(raw.pitchHz) : DEFAULT_SETTINGS.pitchHz,
    sound: typeof raw.sound === 'boolean' ? raw.sound : DEFAULT_SETTINGS.sound,
    haptics: typeof raw.haptics === 'boolean' ? raw.haptics : DEFAULT_SETTINGS.haptics,
    light,
  };
}

async function readJson(key: string): Promise<unknown> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    // Unreadable or corrupt data falls back to defaults.
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`Could not save ${key}.`, error);
  }
}

export async function loadSettings(): Promise<Settings> {
  return sanitizeSettings(await readJson(SETTINGS_KEY));
}

export function saveSettings(settings: Settings): Promise<void> {
  return writeJson(SETTINGS_KEY, settings);
}

export async function loadRecording(): Promise<Segment[]> {
  return normalizeSegments(await readJson(RECORDING_KEY));
}

export function saveRecording(segments: readonly Segment[]): Promise<void> {
  return writeJson(RECORDING_KEY, segments);
}
