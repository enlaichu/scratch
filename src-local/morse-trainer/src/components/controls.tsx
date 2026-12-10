import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

interface ChipProps {
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  tone?: 'default' | 'danger';
  accessibilityLabel?: string;
  testID?: string;
}

/** Small rectangular button used for transport and toggles. */
export function Chip({
  label,
  onPress,
  active = false,
  disabled = false,
  tone = 'default',
  accessibilityLabel,
  testID,
}: ChipProps) {
  const activeColor = tone === 'danger' ? colors.danger : colors.accent;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled, selected: active }}
      style={({ pressed }) => [
        styles.chip,
        active && { backgroundColor: activeColor, borderColor: activeColor },
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

interface StepperProps {
  label: string;
  value: string;
  onDecrease: () => void;
  onIncrease: () => void;
  canDecrease: boolean;
  canIncrease: boolean;
  testID?: string;
}

export function Stepper({
  label,
  value,
  onDecrease,
  onIncrease,
  canDecrease,
  canIncrease,
  testID,
}: StepperProps) {
  return (
    <Row label={label}>
      <View style={styles.stepper}>
        <Chip
          label={'−'}
          onPress={onDecrease}
          disabled={!canDecrease}
          accessibilityLabel={`Decrease ${label}`}
          testID={testID ? `${testID}-down` : undefined}
        />
        <Text style={styles.stepperValue} testID={testID ? `${testID}-value` : undefined}>
          {value}
        </Text>
        <Chip
          label="+"
          onPress={onIncrease}
          disabled={!canIncrease}
          accessibilityLabel={`Increase ${label}`}
          testID={testID ? `${testID}-up` : undefined}
        />
      </View>
    </Row>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  return (
    <Row label={label}>
      <View style={styles.segmented}>
        {options.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            active={option.value === value}
            onPress={() => onChange(option.value)}
            accessibilityLabel={`${label}: ${option.label}`}
            testID={`${label.toLowerCase()}-${option.value}`}
          />
        ))}
      </View>
    </Row>
  );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 10,
    flexShrink: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panelRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipLabel: { color: colors.text, fontSize: 13, fontWeight: '700', letterSpacing: 0.6 },
  chipLabelActive: { color: colors.onAccent },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.35 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 52,
  },
  rowLabel: { color: colors.text, fontSize: 16, flexShrink: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepperValue: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    minWidth: 76,
    textAlign: 'center',
  },
  segmented: { flexDirection: 'row', gap: 6 },
});
