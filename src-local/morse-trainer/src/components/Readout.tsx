import { ComponentRef, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { decodeCode, formatCode } from '../morse/code';
import { CommittedLetter } from '../state/useTrainer';
import { colors, monoFont } from '../theme';
import { Chip } from './controls';

interface Props {
  text: string;
  code: string;
  committed: CommittedLetter | null;
  onBackspace: () => void;
  onClear: () => void;
  editable: boolean;
}

/** Decoded text on top, the letter in progress below. */
export function Readout({ text, code, committed, onBackspace, onClear, editable }: Props) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const candidate = code === '' ? undefined : decodeCode(code);
  const isEmpty = text === '' && code === '';

  let detail: string;
  if (code !== '') {
    detail = `${formatCode(code)}   ${candidate ?? 'no match yet'}`;
  } else if (committed) {
    detail = `${formatCode(committed.code)}   ${committed.char}`;
  } else {
    detail = 'Tap \u00B7  Hold \u2212';
  }

  return (
    <View style={styles.panel}>
      <ScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        <Text
          style={styles.text}
          testID="decoded-text"
          accessibilityLabel={`Decoded text: ${text === '' ? 'empty' : text}`}
        >
          {text}
          <Text style={styles.caret}>{'▌'}</Text>
        </Text>
      </ScrollView>
      <View style={styles.footer}>
        <Text
          style={[styles.detail, code !== '' && styles.detailActive]}
          numberOfLines={1}
          testID="pending-code"
        >
          {detail}
        </Text>
        <Chip
          label={'⌫'}
          onPress={onBackspace}
          disabled={!editable || isEmpty}
          accessibilityLabel="Delete last character"
          testID="backspace"
        />
        <Chip
          label="CLEAR"
          onPress={onClear}
          disabled={isEmpty}
          accessibilityLabel="Clear decoded text"
          testID="clear"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.panel,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 8,
  },
  scroll: { height: 64 },
  scrollContent: { flexGrow: 1, justifyContent: 'flex-end' },
  text: {
    color: colors.text,
    fontFamily: monoFont,
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: 1,
  },
  caret: { color: colors.accent },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detail: { flex: 1, color: colors.textDim, fontFamily: monoFont, fontSize: 15 },
  detailActive: { color: colors.accent },
});
