# Morse Trainer

A Morse code practice app for iOS and Android, written in TypeScript with
React Native and Expo. One codebase serves both platforms, plus a browser
build for quick previews.

<img src="docs/screenshot.png" alt="The app with the letter I keyed in" width="280">

## What it does

- **Key:** tap for a dit, hold for a dah.
- **Decoding tree:** the path lights up while you key. Dit goes left along the
  dotted lines, dah goes right along the dashed lines.
- **Readout:** shows the decoded text and the letter in progress.
- **Tone:** a sine tone follows the key. Pitch is adjustable from 400 to 1000 Hz.
- **Light:** the screen or the phone's torch flashes with the signal.
- **Record and play back:** one take, kept between launches.
- **Play text:** type a message and hear and see it in Morse.
- **Speed:** 5 to 30 WPM. The speed sets how long a dit, a dah and each pause
  may be.

## Run it

```sh
npm install
npm run web        # browser preview, the space bar works as the key
npm test           # unit tests
npm run typecheck
npx expo lint
```

### On a phone

The app uses native audio code, so it does not run in Expo Go. It needs a
development build:

```sh
npx expo run:android          # needs Android Studio
npx expo run:ios              # needs a Mac with Xcode
```

Without a Mac, Expo's cloud service builds the iOS app:

```sh
npx eas-cli@latest build --profile development --platform ios
```

An iOS build needs an Apple Developer account.

## Before a store release

- Replace the placeholder app ID `com.example.morsetrainer` in `app.json`
  (`ios.bundleIdentifier` and `android.package`).
- Replace the default Expo icon and splash images in `assets/`.
- Pick a final app name. "Morse Trainer" is a working title.

## What has been tested

| Area | Status |
|---|---|
| Morse table, timing, decoder, encoder, tree, settings storage | 47 unit tests |
| Keying, decoding, recording, playback, settings in a browser | Driven in headless Chromium, tone output measured |
| Native project generation for iOS and Android | `expo prebuild` succeeds, permissions checked |
| Running on an iPhone or an Android phone | Not tested yet |
| Tone latency on real devices | Not measured yet |
| Torch | Not tested yet, it needs a real device |

The torch runs through a hidden camera preview, because that is how Expo
exposes it. The app asks for camera access when you first choose the torch and
takes no photos or video.

## How decoding works

Timing follows the PARIS standard. One unit lasts `1200 / WPM` milliseconds.

| Signal | Ideal length | The decoder accepts |
|---|---|---|
| Dit | 1 unit | a press shorter than 2 units |
| Dah | 3 units | a press of 2 units or more |
| Gap inside a letter | 1 unit | a pause shorter than 2 units |
| Gap between letters | 3 units | a pause of 2 units or more |
| Gap between words | 7 units | a pause of 5 units or more |

## Layout

```
App.tsx                  entry component
src/TrainerScreen.tsx    the one screen
src/morse/               code table, timing, decoder, encoder, tree (no UI, unit tested)
src/audio/ToneEngine.ts  tone generation with react-native-audio-api
src/light/               torch (phone) and its browser stand-in
src/state/               the trainer hook and saved settings
src/components/          tree chart, key, readout, sheets, small controls
```

## License

No license has been chosen for the app code yet. The starter files and the
placeholder images come from Expo's project template, which is MIT licensed.
See `LICENSE.expo-template.txt`.
