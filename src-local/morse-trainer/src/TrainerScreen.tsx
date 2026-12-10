import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MAX_PITCH_HZ, MIN_PITCH_HZ, PITCH_STEP_HZ } from './audio/pitch';
import { Chip, Row, Segmented, Stepper } from './components/controls';
import { KeyButton } from './components/KeyButton';
import { Readout } from './components/Readout';
import { Sheet } from './components/Sheet';
import { TreeChart } from './components/TreeChart';
import { Torch, torchSupported, useTorchPermissions } from './light/Torch';
import { MAX_WPM, MIN_WPM } from './morse/timing';
import {
  DEFAULT_SETTINGS,
  LightMode,
  loadSettings,
  saveSettings,
  Settings,
} from './state/settings';
import { MAX_PLAY_TEXT_LENGTH, useTrainer } from './state/useTrainer';
import { colors, monoFont } from './theme';

const LIGHT_OPTIONS: readonly { value: LightMode; label: string }[] = torchSupported
  ? [
      { value: 'off', label: 'OFF' },
      { value: 'screen', label: 'SCREEN' },
      { value: 'torch', label: 'TORCH' },
    ]
  : [
      { value: 'off', label: 'OFF' },
      { value: 'screen', label: 'SCREEN' },
    ];

const STATUS_LABEL = { ready: 'READY', record: 'REC', play: 'PLAY' } as const;

function formatSeconds(ms: number): string {
  const seconds = ms / 1000;
  return seconds < 10 ? `${seconds.toFixed(1)} s` : `${Math.round(seconds)} s`;
}

export function TrainerScreen() {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [textOpen, setTextOpen] = useState(false);
  const [playText, setPlayText] = useState('');
  const [textMessage, setTextMessage] = useState('');
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const trainer = useTrainer(settings);
  const [torchPermission, requestTorchPermission] = useTorchPermissions();
  const torchAllowed = torchSupported && torchPermission?.granted === true;

  const showNotice = useCallback((message: string) => {
    if (noticeTimer.current !== null) clearTimeout(noticeTimer.current);
    setNotice(message);
    noticeTimer.current = setTimeout(() => setNotice(''), 5000);
  }, []);

  useEffect(
    () => () => {
      if (noticeTimer.current !== null) clearTimeout(noticeTimer.current);
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    loadSettings().then((loaded) => {
      if (cancelled) return;
      setSettings(loaded);
      setSettingsLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Saving waits for the first load, otherwise the defaults would overwrite
  // the stored settings at launch.
  useEffect(() => {
    if (settingsLoaded) void saveSettings(settings);
  }, [settings, settingsLoaded]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((previous) => ({ ...previous, ...patch }));
  }, []);

  const chooseLight = useCallback(
    async (light: LightMode) => {
      if (light !== 'torch') {
        update({ light });
        return;
      }
      if (torchAllowed) {
        update({ light });
        return;
      }
      const response = await requestTorchPermission();
      if (response.granted) {
        update({ light });
      } else {
        showNotice('The torch needs camera access. Allow it in the system settings.');
      }
    },
    [requestTorchPermission, showNotice, torchAllowed, update],
  );

  const { pressKey, releaseKey } = trainer;
  const sheetOpen = settingsOpen || textOpen;

  // A sheet covers the key, so a signal that is still on has to end.
  useEffect(() => {
    if (sheetOpen) releaseKey();
  }, [releaseKey, sheetOpen]);

  // The space bar works as a key in the browser. The listeners run in the
  // capture phase and stop the event, otherwise a focused button would also
  // react to the space bar.
  useEffect(() => {
    if (Platform.OS !== 'web' || sheetOpen) return undefined;
    const isTyping = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      return target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
    };
    const onDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || isTyping(event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) pressKey();
    };
    const onUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || isTyping(event)) return;
      event.preventDefault();
      event.stopPropagation();
      releaseKey();
    };
    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp, true);
    window.addEventListener('blur', releaseKey);
    return () => {
      window.removeEventListener('keydown', onDown, true);
      window.removeEventListener('keyup', onUp, true);
      window.removeEventListener('blur', releaseKey);
      // Without its key-up listener a held key would never be released.
      releaseKey();
    };
  }, [pressKey, releaseKey, sheetOpen]);

  const startTextPlayback = () => {
    const result = trainer.playText(playText);
    const skippedNote =
      result.skipped.length > 0 ? `No Morse code for: ${result.skipped.join(' ')}` : '';
    if (result.started) {
      setTextMessage('');
      setTextOpen(false);
      if (skippedNote) showNotice(skippedNote);
    } else {
      setTextMessage(skippedNote || 'Type some letters or digits first.');
    }
  };

  const { mode } = trainer;

  // Keep the screen on while a recording or a playback runs.
  useEffect(() => {
    if (mode === 'ready') return undefined;
    const tag = 'morse-trainer';
    activateKeepAwakeAsync(tag).catch(() => undefined);
    return () => {
      deactivateKeepAwake(tag).catch(() => undefined);
    };
  }, [mode]);

  const torchOn = settings.light === 'torch' && torchAllowed;
  const screenFlash = settings.light === 'screen' && trainer.keyActive;

  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 12) },
      ]}
    >
      <StatusBar style="light" />
      {torchOn ? <Torch on={trainer.keyActive} /> : null}

      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Morse Trainer
        </Text>
        <View
          style={[
            styles.status,
            mode === 'record' && styles.statusRecord,
            mode === 'play' && styles.statusPlay,
          ]}
        >
          <Text style={styles.statusLabel} testID="status">
            {STATUS_LABEL[mode]}
          </Text>
        </View>
        <View
          testID="lamp"
          style={[styles.lamp, trainer.keyActive && styles.lampOn]}
          accessibilityLabel={trainer.keyActive ? 'Signal on' : 'Signal off'}
        />
      </View>

      {notice !== '' ? (
        <Text style={styles.notice} accessibilityLiveRegion="polite" testID="notice">
          {notice}
        </Text>
      ) : null}

      <Readout
        text={trainer.text}
        code={trainer.code}
        committed={trainer.committed}
        onBackspace={trainer.backspace}
        onClear={trainer.clearText}
        editable={mode !== 'play'}
      />

      <View style={styles.chart}>
        <TreeChart activeCode={trainer.code} committedCode={trainer.committed?.code ?? null} />
        <Text style={styles.legend}>
          <Text style={{ color: colors.dit }}>{'· dit, go left'}</Text>
          {'      '}
          <Text style={{ color: colors.dah }}>{'− dah, go right'}</Text>
        </Text>
      </View>

      <View style={styles.transport}>
        {mode === 'ready' ? (
          <>
            <Chip
              label={'● REC'}
              onPress={trainer.startRecording}
              accessibilityLabel="Start recording"
              testID="record"
            />
            <Chip
              label={
                trainer.hasRecording
                  ? `▶ ${formatSeconds(trainer.recordingMs)}`
                  : '▶ PLAY'
              }
              onPress={trainer.playRecording}
              disabled={!trainer.hasRecording}
              accessibilityLabel="Play recording"
              testID="play"
            />
          </>
        ) : (
          <Chip
            label={'■ STOP'}
            onPress={trainer.stop}
            active
            tone={mode === 'record' ? 'danger' : 'default'}
            accessibilityLabel={mode === 'record' ? 'Stop recording' : 'Stop playback'}
            testID="stop"
          />
        )}
        <View style={styles.spacer} />
        <Chip
          label="TEXT"
          onPress={() => setTextOpen(true)}
          disabled={mode === 'record'}
          accessibilityLabel="Play text as Morse code"
          testID="open-text"
        />
        <Chip
          label={'\u266A'}
          onPress={() => update({ sound: !settings.sound })}
          active={settings.sound}
          accessibilityLabel={settings.sound ? 'Sound on' : 'Sound off'}
          testID="sound"
        />
        <Chip
          label={'⚙'}
          onPress={() => setSettingsOpen(true)}
          accessibilityLabel="Settings"
          testID="open-settings"
        />
      </View>

      <KeyButton
        active={trainer.keyActive}
        disabled={mode === 'play'}
        onPressIn={trainer.pressKey}
        onPressOut={trainer.releaseKey}
      />

      {screenFlash ? <View style={styles.flash} testID="screen-flash" /> : null}

      <Sheet title="Settings" visible={settingsOpen} onClose={() => setSettingsOpen(false)}>
        <Stepper
          label="Speed"
          value={`${settings.wpm} WPM`}
          onDecrease={() => update({ wpm: settings.wpm - 1 })}
          onIncrease={() => update({ wpm: settings.wpm + 1 })}
          canDecrease={settings.wpm > MIN_WPM}
          canIncrease={settings.wpm < MAX_WPM}
          testID="wpm"
        />
        <Stepper
          label="Pitch"
          value={`${settings.pitchHz} Hz`}
          onDecrease={() => update({ pitchHz: settings.pitchHz - PITCH_STEP_HZ })}
          onIncrease={() => update({ pitchHz: settings.pitchHz + PITCH_STEP_HZ })}
          canDecrease={settings.pitchHz > MIN_PITCH_HZ}
          canIncrease={settings.pitchHz < MAX_PITCH_HZ}
          testID="pitch"
        />
        <Segmented label="Light" options={LIGHT_OPTIONS} value={settings.light} onChange={chooseLight} />
        {Platform.OS !== 'web' ? (
          <Row label="Vibrate on key press">
            <Switch
              value={settings.haptics}
              onValueChange={(haptics) => update({ haptics })}
              trackColor={{ true: colors.accent, false: colors.border }}
              accessibilityLabel="Vibrate on key press"
            />
          </Row>
        ) : null}
        <Text style={styles.hint}>
          A slower speed gives you more time for each dit, dah and pause.
        </Text>
      </Sheet>

      <Sheet title="Play text" visible={textOpen} onClose={() => setTextOpen(false)}>
        <TextInput
          testID="text-input"
          style={styles.input}
          value={playText}
          onChangeText={(value) => {
            setPlayText(value);
            setTextMessage('');
          }}
          placeholder="Type a message"
          placeholderTextColor={colors.textDim}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={MAX_PLAY_TEXT_LENGTH}
          returnKeyType="go"
          onSubmitEditing={startTextPlayback}
          accessibilityLabel="Text to play as Morse code"
        />
        {textMessage !== '' ? (
          <Text style={styles.notice} testID="text-message">
            {textMessage}
          </Text>
        ) : null}
        <View style={styles.sheetActions}>
          <Text style={styles.hint}>{`Plays at ${settings.wpm} WPM.`}</Text>
          <Chip
            label={'▶ PLAY'}
            onPress={startTextPlayback}
            active
            accessibilityLabel="Play text"
            testID="play-text"
          />
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 14,
    gap: 10,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, color: colors.text, fontSize: 20, fontWeight: '800' },
  status: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusRecord: { backgroundColor: colors.danger, borderColor: colors.danger },
  statusPlay: { backgroundColor: colors.success, borderColor: colors.success },
  statusLabel: { color: colors.text, fontFamily: monoFont, fontSize: 12, fontWeight: '700' },
  lamp: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panelRaised,
  },
  lampOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  notice: { color: colors.accent, fontSize: 14 },
  chart: { flex: 1, minHeight: 170, alignItems: 'center', gap: 2 },
  legend: { color: colors.textDim, fontSize: 12 },
  transport: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  spacer: { flex: 1 },
  flash: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FFFFFF',
    opacity: 0.88,
    pointerEvents: 'none',
  },
  hint: { flex: 1, color: colors.textDim, fontSize: 13, paddingVertical: 8 },
  input: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    color: colors.text,
    fontFamily: monoFont,
    fontSize: 18,
    paddingHorizontal: 12,
    marginVertical: 8,
  },
  sheetActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
