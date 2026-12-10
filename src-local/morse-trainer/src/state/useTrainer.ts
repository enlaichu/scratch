import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { ToneEngine } from '../audio/ToneEngine';
import { DecoderEvent, KeyingDecoder } from '../morse/decoder';
import { normalizeSegments, Segment, segmentsEndMs, textToSegments } from '../morse/sequence';
import { decodeThresholds } from '../morse/timing';
import { loadRecording, saveRecording, Settings } from './settings';

export type Mode = 'ready' | 'record' | 'play';

export interface CommittedLetter {
  code: string;
  char: string;
}

/** The decoded text keeps only its most recent characters. */
const MAX_TEXT_LENGTH = 400;
/** A recording stops by itself at either of these limits. */
export const MAX_RECORDING_MS = 3 * 60 * 1000;
const MAX_RECORDING_SEGMENTS = 1500;
/** Longest text the player accepts. */
export const MAX_PLAY_TEXT_LENGTH = 280;

interface RecordingDraft {
  /** Time of the first key-down. Null until the user keys something. */
  base: number | null;
  openStartMs: number | null;
  segments: Segment[];
}

interface Playback {
  timer: ReturnType<typeof setTimeout> | null;
}

export interface PlayTextResult {
  started: boolean;
  /** Characters without a Morse code that were left out. */
  skipped: string[];
}

function now(): number {
  return performance.now();
}

/**
 * Owns everything that happens when the key moves: tone, haptics, decoding,
 * recording and playback. The screen only renders the returned state.
 */
export function useTrainer(settings: Settings) {
  const [text, setText] = useState('');
  const [code, setCode] = useState('');
  const [committed, setCommitted] = useState<CommittedLetter | null>(null);
  const [keyActive, setKeyActive] = useState(false);
  const [mode, setModeState] = useState<Mode>('ready');
  const [recording, setRecording] = useState<Segment[]>([]);

  // One engine and one decoder live as long as the screen does.
  const [engine] = useState(() => new ToneEngine());
  const [decoder] = useState(() => new KeyingDecoder(settings.wpm));

  // Event handlers read the latest settings through this ref, so they do not
  // have to be recreated on every change.
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  const modeRef = useRef<Mode>('ready');
  const deadlineTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draft = useRef<RecordingDraft | null>(null);
  const playback = useRef<Playback | null>(null);
  /** True while the user's finger holds the key. */
  const userHolding = useRef(false);

  const setMode = useCallback((next: Mode) => {
    modeRef.current = next;
    setModeState(next);
  }, []);

  const applyEvents = useCallback((events: DecoderEvent[]) => {
    for (const event of events) {
      if (event.type === 'element') {
        setCode(event.code);
        setCommitted(null);
      } else if (event.type === 'char') {
        setCode('');
        setCommitted({ code: event.code, char: event.char });
        setText((previous) => (previous + event.char).slice(-MAX_TEXT_LENGTH));
      } else {
        setText((previous) => (previous + ' ').slice(-MAX_TEXT_LENGTH));
      }
    }
  }, []);

  const clearDeadline = useCallback(() => {
    if (deadlineTimer.current !== null) clearTimeout(deadlineTimer.current);
    deadlineTimer.current = null;
  }, []);

  /**
   * Waits for the decoder's next deadline and reports what it produces, then
   * waits for the one after it. `wallOffset` maps decoder time to wall-clock
   * time: 0 for live keying, the playback origin for scheduled playback.
   */
  const armDeadlineRef = useRef<(wallOffset: number) => void>(() => undefined);
  const armDeadline = useCallback(
    (wallOffset: number) => {
      clearDeadline();
      const deadline = decoder.nextDeadline();
      if (deadline === null) return;
      const delay = Math.max(0, deadline + wallOffset - now());
      deadlineTimer.current = setTimeout(() => {
        deadlineTimer.current = null;
        applyEvents(decoder.poll(deadline));
        armDeadlineRef.current(wallOffset);
      }, delay);
    },
    [applyEvents, clearDeadline, decoder],
  );
  useEffect(() => {
    armDeadlineRef.current = armDeadline;
  }, [armDeadline]);

  const signalDown = useCallback(
    (t: number) => {
      clearDeadline();
      applyEvents(decoder.keyDown(t));
      setKeyActive(true);
    },
    [applyEvents, clearDeadline, decoder],
  );

  const signalUp = useCallback(
    (t: number, wallOffset: number) => {
      applyEvents(decoder.keyUp(t));
      setKeyActive(false);
      armDeadline(wallOffset);
    },
    [applyEvents, armDeadline, decoder],
  );

  /** Drops pending input and clears the readout. */
  const resetSession = useCallback(() => {
    clearDeadline();
    decoder.reset();
    userHolding.current = false;
    engine.silence();
    setKeyActive(false);
    setText('');
    setCode('');
    setCommitted(null);
  }, [clearDeadline, decoder, engine]);

  const finishRecording = useCallback(() => {
    const current = draft.current;
    draft.current = null;
    if (modeRef.current === 'record') setMode('ready');
    if (!current) return;
    const segments = normalizeSegments(current.segments);
    // An empty take keeps the previous recording.
    if (segments.length === 0) return;
    setRecording(segments);
    void saveRecording(segments);
  }, [setMode]);

  const releaseKey = useCallback(() => {
    if (!userHolding.current) return;
    userHolding.current = false;
    const t = now();
    engine.keyUp();
    const current = draft.current;
    if (current && current.base !== null && current.openStartMs !== null) {
      const durationMs = Math.max(1, t - current.base - current.openStartMs);
      current.segments.push({ startMs: current.openStartMs, durationMs });
      current.openStartMs = null;
    }
    signalUp(t, 0);
    if (
      current &&
      current.base !== null &&
      (current.segments.length >= MAX_RECORDING_SEGMENTS || t - current.base >= MAX_RECORDING_MS)
    ) {
      finishRecording();
    }
  }, [engine, finishRecording, signalUp]);

  const pressKey = useCallback(() => {
    if (modeRef.current === 'play' || userHolding.current) return;
    userHolding.current = true;
    const t = now();
    engine.keyDown();
    if (settingsRef.current.haptics && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    }
    const current = draft.current;
    if (current) {
      if (current.base === null) current.base = t;
      current.openStartMs = t - current.base;
    }
    signalDown(t);
  }, [engine, signalDown]);

  /**
   * Ends playback. `completed` is true when the sequence ran to its end; the
   * last letter is then shown even if its timer has not fired yet. A manual
   * stop discards the letter in progress, since a partial letter would decode
   * to the wrong character.
   */
  const stopPlayback = useCallback(
    (completed = false) => {
      const current = playback.current;
      if (!current) return;
      playback.current = null;
      if (current.timer !== null) clearTimeout(current.timer);
      clearDeadline();
      engine.silence();
      if (completed) applyEvents(decoder.flush());
      // Forget the timing so that no stray word space follows.
      decoder.reset();
      setCode('');
      setKeyActive(false);
      if (modeRef.current === 'play') setMode('ready');
    },
    [applyEvents, clearDeadline, decoder, engine, setMode],
  );

  const stop = useCallback(() => {
    if (modeRef.current === 'play') stopPlayback();
    if (modeRef.current === 'record') {
      releaseKey();
      finishRecording();
    }
  }, [finishRecording, releaseKey, stopPlayback]);

  const playSegments = useCallback(
    (segments: readonly Segment[]) => {
      stop();
      if (segments.length === 0) return false;
      resetSession();
      setMode('play');

      const edges: { t: number; down: boolean }[] = [];
      for (const segment of segments) {
        edges.push({ t: segment.startMs, down: true });
        edges.push({ t: segment.startMs + segment.durationMs, down: false });
      }
      const endMs = segmentsEndMs(segments);
      // The last letter is committed one letter gap after the final key-up.
      const finishMs = endMs + decodeThresholds(settingsRef.current.wpm).letterGapMs + 30;

      const leadMs = engine.schedule(segments);
      const origin = now() + leadMs;
      const state: Playback = { timer: null };
      playback.current = state;
      let index = 0;

      const step = () => {
        if (playback.current !== state) return;
        const elapsed = now() - origin;
        while (index < edges.length && edges[index].t <= elapsed + 1) {
          const edge = edges[index];
          index += 1;
          if (edge.down) signalDown(edge.t);
          else signalUp(edge.t, origin);
        }
        if (index < edges.length) {
          state.timer = setTimeout(step, Math.max(0, edges[index].t - (now() - origin)));
        } else if (elapsed < finishMs) {
          state.timer = setTimeout(step, Math.max(0, finishMs - elapsed));
        } else {
          stopPlayback(true);
        }
      };
      state.timer = setTimeout(step, leadMs);
      return true;
    },
    [engine, resetSession, setMode, signalDown, signalUp, stop, stopPlayback],
  );

  const playRecording = useCallback(() => playSegments(recording), [playSegments, recording]);

  const playText = useCallback(
    (input: string): PlayTextResult => {
      const encoded = textToSegments(
        input.slice(0, MAX_PLAY_TEXT_LENGTH),
        settingsRef.current.wpm,
      );
      const started = playSegments(encoded.segments);
      return { started, skipped: encoded.skipped };
    },
    [playSegments],
  );

  const startRecording = useCallback(() => {
    stop();
    resetSession();
    draft.current = { base: null, openStartMs: null, segments: [] };
    setMode('record');
  }, [resetSession, setMode, stop]);

  const clearText = useCallback(() => {
    if (modeRef.current === 'play') stopPlayback();
    resetSession();
  }, [resetSession, stopPlayback]);

  /** Removes the letter in progress, or the last decoded character. */
  const backspace = useCallback(() => {
    if (modeRef.current === 'play') return;
    if (decoder.pendingCode !== '' || decoder.isDown) {
      clearDeadline();
      decoder.reset();
      userHolding.current = false;
      engine.silence();
      setKeyActive(false);
      setCode('');
      return;
    }
    setCommitted(null);
    setText((previous) => previous.slice(0, -1));
  }, [clearDeadline, decoder, engine]);

  // Keep the engine and decoder in step with the settings. A change of speed
  // or sound would leave a running playback out of step, so it stops.
  useEffect(() => {
    decoder.setWpm(settings.wpm);
    if (modeRef.current === 'play') stopPlayback();
  }, [decoder, settings.wpm, stopPlayback]);

  useEffect(() => {
    engine.setEnabled(settings.sound);
    if (modeRef.current === 'play') stopPlayback();
  }, [engine, settings.sound, stopPlayback]);

  useEffect(() => {
    engine.setPitch(settings.pitchHz);
  }, [engine, settings.pitchHz]);

  useEffect(() => {
    let cancelled = false;
    loadRecording().then((segments) => {
      if (!cancelled && segments.length > 0) setRecording(segments);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Stop everything when the app leaves the foreground.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        engine.resume();
        return;
      }
      stop();
      releaseKey();
      engine.suspend();
    });
    return () => subscription.remove();
  }, [engine, releaseKey, stop]);

  useEffect(
    () => () => {
      if (deadlineTimer.current !== null) clearTimeout(deadlineTimer.current);
      if (playback.current?.timer != null) clearTimeout(playback.current.timer);
      playback.current = null;
      engine.dispose();
    },
    [engine],
  );

  return {
    text,
    code,
    committed,
    keyActive,
    mode,
    recordingMs: segmentsEndMs(recording),
    hasRecording: recording.length > 0,
    pressKey,
    releaseKey,
    startRecording,
    playRecording,
    playText,
    stop,
    clearText,
    backspace,
  };
}
