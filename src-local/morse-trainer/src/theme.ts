import { Platform } from 'react-native';

export const colors = {
  background: '#0B1220',
  panel: '#121C31',
  panelRaised: '#1A2743',
  border: '#2B3B5E',
  text: '#E8EEF9',
  textDim: '#8FA0BF',
  dit: '#4CC9F0',
  ditDim: '#2F6F8C',
  dah: '#FFB020',
  dahDim: '#7A5E24',
  accent: '#FFB020',
  onAccent: '#1B1300',
  success: '#3DDC97',
  danger: '#FF5D5D',
  overlay: 'rgba(3, 7, 15, 0.72)',
};

export const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
});

/** The system font. Native platforms use it by default, the browser needs a name. */
export const sansFont = Platform.select({
  web: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  default: undefined,
});
