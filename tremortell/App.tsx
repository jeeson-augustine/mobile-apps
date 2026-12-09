import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReportFlow from './src/ReportFlow';

/** TremorTell – created by Jeeson Augustine, co-authored with Claude (Anthropic). */
export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <ReportFlow />
    </SafeAreaProvider>
  );
}
