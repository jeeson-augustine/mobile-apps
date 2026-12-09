import { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chip, text } from './components/ui';
import { colors } from './components/theme';
import { CREDIT_LINE } from './config/credits';
import { languageName, MLKIT_SCRIPT_NAMES } from './config/languages';
import { clearHistory } from './services/history';
import { supportedLanguages } from './services/ocr';
import { saveSettings, setCloudKey, type Settings } from './services/settings';

export default function SettingsScreen({
  settings,
  hasCloudKey,
  onChange,
  onCloudKeyChange,
  onHistoryCleared,
  onClose,
}: {
  settings: Settings;
  hasCloudKey: boolean;
  onChange: (s: Settings) => void;
  onCloudKeyChange: (key: string | null) => void;
  onHistoryCleared: () => void;
  onClose: () => void;
}) {
  const ios = Platform.OS === 'ios';
  const [langs, setLangs] = useState<string[]>([]);
  const [keyDraft, setKeyDraft] = useState('');

  useEffect(() => {
    supportedLanguages().then(setLangs);
  }, []);

  function update(next: Settings) {
    onChange(next);
    saveSettings(next);
  }

  function toggleLanguage(code: string) {
    if (!ios) {
      // Android: one script, or all (auto).
      update({ ...settings, languages: settings.languages[0] === code ? [] : [code] });
      return;
    }
    const has = settings.languages.includes(code);
    update({ ...settings, languages: has ? settings.languages.filter((c) => c !== code) : [...settings.languages, code] });
  }

  async function saveKey() {
    await setCloudKey(keyDraft);
    onCloudKeyChange(keyDraft.trim() || null);
    setKeyDraft('');
    Alert.alert('Textly', keyDraft.trim() ? 'Key saved on this phone.' : 'Key removed.');
  }

  async function removeKey() {
    await setCloudKey('');
    onCloudKeyChange(null);
    update({ ...settings, useCloud: false });
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" onPress={onClose} hitSlop={12}>
          <Text style={styles.link}>‹ Back</Text>
        </Pressable>
        <Text style={styles.topTitle}>Settings</Text>
        <View style={{ width: 56 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={text.h2}>Language</Text>
          <Text style={[text.muted, { marginBottom: 10 }]}>
            {ios
              ? 'Automatic works for most pages. If a page comes out wrong, pick its language(s) here; the first one picked counts most.'
              : 'Automatic runs every script model and keeps the best result. Pick one script to make reading faster.'}
          </Text>
          <View style={styles.chips}>
            <Chip label="Automatic" selected={settings.languages.length === 0} onPress={() => update({ ...settings, languages: [] })} />
            {langs.map((code) => (
              <Chip key={code} label={languageName(code)} selected={settings.languages.includes(code)} onPress={() => toggleLanguage(code)} />
            ))}
          </View>
          {!ios && (
            <Text style={text.muted}>
              On Android the phone reads: {Object.values(MLKIT_SCRIPT_NAMES).join('; ')}. For Arabic, Hebrew, Cyrillic, Greek,
              Thai, Tamil, Bengali and other scripts, use Google Cloud Vision below.
            </Text>
          )}
        </Card>

        <Card>
          <Text style={text.h2}>Optional: Google Cloud Vision</Text>
          <Text style={[text.muted, { marginBottom: 10 }]}>
            Reads handwriting and many more languages than the phone can, but sends the image to Google and needs your own
            API key (free for the first 1,000 pages a month, then paid). Off unless you add a key. The key stays in this
            phone's secure storage.
          </Text>
          {hasCloudKey ? (
            <>
              <View style={styles.switchRow}>
                <Text style={[text.body, { flex: 1 }]}>Always use Cloud Vision</Text>
                <Switch value={settings.useCloud} onValueChange={(v) => update({ ...settings, useCloud: v })} />
              </View>
              <Text style={text.muted}>When off, a "Try Google Cloud Vision" button appears under each result.</Text>
              <Button title="Remove key" variant="secondary" onPress={removeKey} />
            </>
          ) : (
            <>
              <TextInput
                style={styles.input}
                value={keyDraft}
                onChangeText={setKeyDraft}
                placeholder="Paste your Cloud Vision API key"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
              />
              <Button title="Save key" onPress={saveKey} disabled={!keyDraft.trim()} />
              <Pressable onPress={() => Linking.openURL('https://cloud.google.com/vision/docs/setup')}>
                <Text style={[styles.link, { marginTop: 10, fontSize: 14 }]}>How to get a key</Text>
              </Pressable>
            </>
          )}
        </Card>

        <Card>
          <Text style={text.h2}>Privacy</Text>
          <Text style={text.muted}>
            Text is read on the phone. Nothing is uploaded unless you turn on Google Cloud Vision. Recent scans are kept only
            on this phone.
          </Text>
          <Button
            title="Clear recent scans"
            variant="secondary"
            onPress={() =>
              Alert.alert('Clear recent scans?', undefined, [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Clear', style: 'destructive', onPress: () => clearHistory().then(onHistoryCleared) },
              ])
            }
          />
        </Card>

        <Text style={[text.muted, { textAlign: 'center', marginTop: 12 }]}>{CREDIT_LINE}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 18, paddingBottom: 40 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  topTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  link: { color: colors.accent, fontSize: 16, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 },
  switchRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  input: {
    backgroundColor: colors.cardAlt,
    color: colors.text,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    fontSize: 15,
  },
});
