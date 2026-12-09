import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, text } from './components/ui';
import { colors } from './components/theme';
import { callButtons, emergencyNumbersFor } from './config/emergencyNumbers';
import type { Place } from './services/location';
import { buildEmergencyText } from './services/reportText';
import { callNumber, shareText, shareVoice, smsText } from './services/send';
import { MAX_VOICE_SECONDS, useVoiceNote } from './services/voice';

export const NOT_A_REPLACEMENT =
  'TremorTell does not replace calling emergency services. If anyone is hurt, trapped or in danger, call the emergency number now.';

export default function EmergencyScreen({
  countryCode,
  place,
  feltAt,
  onClose,
}: {
  countryCode?: string;
  place: Place | null;
  feltAt: number;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { numbers, known } = emergencyNumbersFor(countryCode);
  const buttons = callButtons(numbers);
  const voice = useVoiceNote(`sos-${feltAt}`);
  const message = buildEmergencyText(place, feltAt);

  async function call(n: string) {
    if (!(await callNumber(n))) Alert.alert('Cannot open the phone app', `Dial ${n} by hand.`);
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 18, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30 }}
    >
      <Text style={[text.h1, { color: colors.danger }]}>Emergency</Text>
      <View style={styles.banner}>
        <Text style={styles.bannerText}>{NOT_A_REPLACEMENT}</Text>
      </View>

      <Card>
        <Text style={text.h2}>Call for help{countryCode && known ? ` (${countryCode})` : ''}</Text>
        {buttons.map((b, i) => (
          <Button
            key={b.number}
            testID={`call-${b.number}`}
            title={`📞  ${b.label}  ${b.number}`}
            variant={i === 0 ? 'danger' : 'secondary'}
            onPress={() => call(b.number)}
          />
        ))}
        <Text style={[text.muted, { marginTop: 10 }]}>
          {known
            ? 'One tap opens your phone app with the number; press call to connect.'
            : "We don't know the local number for where you are. 112 works from mobile phones in Europe and many other countries; if it doesn't connect, use your local emergency number."}
        </Text>
      </Card>

      <Card>
        <Text style={text.h2}>Tell someone where you are</Text>
        <Text style={text.muted}>{message}</Text>
        <Button title="✉️  Send my location by SMS" onPress={() => smsText(message)} />
        <Button title="Share my location…" variant="secondary" onPress={() => shareText(message)} />
      </Card>

      <Card>
        <Text style={text.h2}>Voice message</Text>
        <Text style={text.muted}>
          Record up to {MAX_VOICE_SECONDS / 60} minutes describing where you are and what you need, then send it to family,
          friends or helpers through any messaging app.
        </Text>
        {voice.recording ? (
          <Button title={`⏹  Stop (${voice.elapsed}s)`} variant="danger" onPress={voice.stop} />
        ) : voice.note ? (
          <>
            <Button title={`📤  Send voice message (${voice.note.seconds}s)`} onPress={() => shareVoice(voice.note!.uri)} />
            <Button title={voice.playing ? '⏸  Pause' : '▶️  Listen'} variant="secondary" onPress={voice.play} />
            <Button title="Record again" variant="secondary" onPress={voice.discard} />
          </>
        ) : (
          <Button title="🎙  Record voice message" variant="secondary" onPress={voice.start} />
        )}
        {voice.error ? <Text style={[text.muted, { color: colors.warn }]}>{voice.error}</Text> : null}
      </Card>

      <Card>
        <Text style={text.h2}>While it shakes</Text>
        <Text style={text.body}>
          • Drop, cover and hold on: get down, take cover under a sturdy table, hold on.{'\n'}• Stay away from windows,
          shelves and outside walls.{'\n'}• Outdoors: move away from buildings, trees and power lines.
        </Text>
        <Text style={[text.h2, { marginTop: 12 }]}>After the shaking</Text>
        <Text style={text.body}>
          • Expect aftershocks.{'\n'}• Check yourself and others for injuries.{'\n'}• Leave damaged buildings; don't use
          lifts.{'\n'}• Smell gas? Get out and don't use switches or flames.{'\n'}• Near the coast after strong or long
          shaking: go to high ground at once.{'\n'}• Follow official alerts and local authorities.
        </Text>
      </Card>

      <Button title="Back" variant="secondary" onPress={onClose} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: '#7F1D1D', borderRadius: 14, padding: 14, marginVertical: 12 },
  bannerText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', lineHeight: 21 },
});
