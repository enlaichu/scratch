import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '../theme';

interface Props {
  active: boolean;
  disabled: boolean;
  onPressIn: () => void;
  onPressOut: () => void;
}

/** The Morse key. Press starts the signal, release ends it. */
export function KeyButton({ active, disabled, onPressIn, onPressOut }: Props) {
  return (
    <Pressable
      testID="morse-key"
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="Morse key"
      accessibilityHint="Tap for a dit, hold for a dah"
      accessibilityState={{ disabled }}
      style={[styles.key, active && styles.keyActive, disabled && styles.keyDisabled]}
    >
      <Text style={[styles.label, active && styles.labelActive]}>
        {disabled ? 'PLAYING' : 'KEY'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  key: {
    height: 128,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.accent,
    backgroundColor: colors.panelRaised,
    alignItems: 'center',
    justifyContent: 'center',
    // Stops the browser from selecting text or scrolling while keying.
    userSelect: 'none',
  },
  keyActive: { backgroundColor: colors.accent },
  keyDisabled: { borderColor: colors.border, opacity: 0.6 },
  label: { color: colors.accent, fontSize: 22, fontWeight: '800', letterSpacing: 6 },
  labelActive: { color: colors.onAccent },
});
