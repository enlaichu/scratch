import { CameraView, useCameraPermissions } from 'expo-camera';
import { StyleSheet } from 'react-native';

/** The camera torch exists on phones only. See Torch.web.tsx for the browser. */
export const torchSupported = true;

export { useCameraPermissions as useTorchPermissions };

/**
 * Drives the camera torch. Expo exposes the torch through the camera view, so
 * a tiny hidden preview has to stay mounted while torch mode is on.
 */
export function Torch({ on }: { on: boolean }) {
  return (
    <CameraView
      style={styles.hidden}
      facing="back"
      enableTorch={on}
      animateShutter={false}
    />
  );
}

const styles = StyleSheet.create({
  hidden: { position: 'absolute', left: 0, top: 0, width: 2, height: 2, pointerEvents: 'none' },
});
