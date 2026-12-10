import { AudioContext, AudioManager, GainNode, OscillatorNode } from 'react-native-audio-api';

import { Segment } from '../morse/sequence';
import { clampPitch, DEFAULT_PITCH_HZ } from './pitch';

/** Loudness of the tone, from 0 to 1. Kept below 1 to leave headroom. */
const LEVEL = 0.5;
/** Fade time at each key edge. Without a fade every edge would click. */
const EDGE_SECONDS = 0.004;
/** Time constant for live keying, tuned to reach the level in about EDGE_SECONDS. */
const LIVE_TIME_CONSTANT = EDGE_SECONDS / 3;
/** How far ahead scheduled playback starts, so the first edge is not late. */
const SCHEDULE_LEAD_SECONDS = 0.08;

/**
 * Sine-wave sidetone.
 *
 * One oscillator runs all the time into a gain node that sits at zero. Keying
 * only moves the gain, which avoids the start-up delay of creating a new
 * oscillator for each press.
 *
 * Every method is safe to call when audio is unavailable: failures turn the
 * engine silent and never throw into the UI.
 */
export class ToneEngine {
  private context: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private pitchHz = DEFAULT_PITCH_HZ;
  private enabled = true;
  private failed = false;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.silence();
  }

  setPitch(hz: number): void {
    this.pitchHz = clampPitch(hz);
    if (this.oscillator && this.context) {
      this.guard(() => {
        this.oscillator!.frequency.setValueAtTime(this.pitchHz, this.context!.currentTime);
      });
    }
  }

  /** Starts the tone now. Call from the key-down handler. */
  keyDown(): void {
    if (!this.enabled) return;
    const nodes = this.ensure();
    if (!nodes) return;
    this.guard(() => {
      const now = nodes.context.currentTime;
      nodes.gain.gain.cancelScheduledValues(now);
      nodes.gain.gain.setTargetAtTime(LEVEL, now, LIVE_TIME_CONSTANT);
    });
  }

  /** Stops the tone now. Call from the key-up handler. */
  keyUp(): void {
    this.silence();
  }

  /**
   * Schedules a whole keying sequence on the audio clock, which keeps the
   * rhythm exact even when the JavaScript thread is busy.
   *
   * Returns the delay in milliseconds before the first segment sounds. The
   * caller uses it to line up the visuals. The delay is the same whether or
   * not sound is enabled.
   */
  schedule(segments: readonly Segment[]): number {
    const leadMs = SCHEDULE_LEAD_SECONDS * 1000;
    if (!this.enabled) return leadMs;
    const nodes = this.ensure();
    if (!nodes) return leadMs;
    this.guard(() => {
      const param = nodes.gain.gain;
      const origin = nodes.context.currentTime + SCHEDULE_LEAD_SECONDS;
      param.cancelScheduledValues(nodes.context.currentTime);
      param.setValueAtTime(0, nodes.context.currentTime);
      for (const segment of segments) {
        const start = origin + segment.startMs / 1000;
        const end = Math.max(
          origin + (segment.startMs + segment.durationMs) / 1000,
          start + EDGE_SECONDS,
        );
        param.setValueAtTime(0, start);
        param.linearRampToValueAtTime(LEVEL, start + EDGE_SECONDS);
        param.setValueAtTime(LEVEL, end);
        param.linearRampToValueAtTime(0, end + EDGE_SECONDS);
      }
    });
    return leadMs;
  }

  /** Cancels everything scheduled and fades to silence. */
  silence(): void {
    if (!this.context || !this.gain) return;
    this.guard(() => {
      const now = this.context!.currentTime;
      this.gain!.gain.cancelScheduledValues(now);
      this.gain!.gain.setTargetAtTime(0, now, LIVE_TIME_CONSTANT);
    });
  }

  /** Releases the audio device while the app is in the background. */
  suspend(): void {
    if (!this.context) return;
    this.silence();
    this.context.suspend().catch(() => undefined);
  }

  resume(): void {
    if (!this.context) return;
    this.context.resume().catch(() => undefined);
  }

  dispose(): void {
    const context = this.context;
    this.guard(() => this.oscillator?.stop());
    this.context = null;
    this.oscillator = null;
    this.gain = null;
    context?.close().catch(() => undefined);
  }

  /**
   * Creates the audio graph on first use. Browsers only allow audio to start
   * from a user gesture, so this runs from the first key press.
   */
  private ensure(): { context: AudioContext; gain: GainNode } | null {
    if (this.failed) return null;
    if (this.context && this.gain) {
      if (this.context.state === 'suspended') this.resume();
      return { context: this.context, gain: this.gain };
    }
    try {
      // 'playback' keeps the tone audible when the iPhone ring switch is set
      // to silent. 'mixWithOthers' leaves other apps' audio running.
      AudioManager.setSystemOptions({
        ios: { category: 'playback', mode: 'default', options: ['mixWithOthers'] },
      });
      const context = new AudioContext({ latencyHint: 'interactive' });
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.connect(context.destination);
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(this.pitchHz, context.currentTime);
      oscillator.connect(gain);
      oscillator.start();
      this.context = context;
      this.gain = gain;
      this.oscillator = oscillator;
      if (context.state === 'suspended') this.resume();
      return { context, gain };
    } catch (error) {
      this.failed = true;
      console.warn('Audio is unavailable, the tone is disabled.', error);
      return null;
    }
  }

  private guard(action: () => void): void {
    try {
      action();
    } catch (error) {
      console.warn('Audio command failed.', error);
    }
  }
}
