import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from './src/theme';
import { TrainerScreen } from './src/TrainerScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <View style={styles.backdrop}>
        <TrainerScreen />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.background },
});
