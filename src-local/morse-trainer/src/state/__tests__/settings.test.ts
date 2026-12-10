import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DEFAULT_SETTINGS,
  loadRecording,
  loadSettings,
  sanitizeSettings,
  saveRecording,
  saveSettings,
} from '../settings';

describe('sanitizeSettings', () => {
  it('falls back to defaults for anything that is not an object', () => {
    for (const input of [null, undefined, 'x', 7, true]) {
      expect(sanitizeSettings(input)).toEqual(DEFAULT_SETTINGS);
    }
  });

  it('keeps valid values', () => {
    const settings = { wpm: 20, pitchHz: 600, sound: false, haptics: false, light: 'screen' };
    expect(sanitizeSettings(settings)).toEqual(settings);
  });

  it('clamps numbers and replaces values of the wrong type', () => {
    expect(
      sanitizeSettings({ wpm: 500, pitchHz: 10, sound: 'yes', haptics: 1, light: 'laser' }),
    ).toEqual({ ...DEFAULT_SETTINGS, wpm: 30, pitchHz: 400 });
    expect(sanitizeSettings({ wpm: Number.NaN, pitchHz: Number.POSITIVE_INFINITY })).toEqual(
      DEFAULT_SETTINGS,
    );
  });

  it('snaps the pitch to its 50 Hz steps', () => {
    expect(sanitizeSettings({ pitchHz: 712 }).pitchHz).toBe(700);
  });

  it('fills in fields missing from older saved data', () => {
    expect(sanitizeSettings({ wpm: 8 })).toEqual({ ...DEFAULT_SETTINGS, wpm: 8 });
  });
});

describe('storage', () => {
  beforeEach(() => AsyncStorage.clear());

  it('returns defaults when nothing is stored', async () => {
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(await loadRecording()).toEqual([]);
  });

  it('round-trips settings and a recording', async () => {
    const settings = { ...DEFAULT_SETTINGS, wpm: 18, sound: false };
    await saveSettings(settings);
    expect(await loadSettings()).toEqual(settings);

    const recording = [
      { startMs: 0, durationMs: 100 },
      { startMs: 250, durationMs: 300 },
    ];
    await saveRecording(recording);
    expect(await loadRecording()).toEqual(recording);
  });

  it('survives corrupt stored data', async () => {
    await AsyncStorage.setItem('morse-trainer/settings/v1', '{not json');
    await AsyncStorage.setItem('morse-trainer/recording/v1', '"nonsense"');
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(await loadRecording()).toEqual([]);
  });
});
