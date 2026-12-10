export const MIN_PITCH_HZ = 400;
export const MAX_PITCH_HZ = 1000;
export const DEFAULT_PITCH_HZ = 700;
export const PITCH_STEP_HZ = 50;

export function clampPitch(hz: number): number {
  if (!Number.isFinite(hz)) return DEFAULT_PITCH_HZ;
  const stepped = Math.round(hz / PITCH_STEP_HZ) * PITCH_STEP_HZ;
  return Math.min(MAX_PITCH_HZ, Math.max(MIN_PITCH_HZ, stepped));
}
