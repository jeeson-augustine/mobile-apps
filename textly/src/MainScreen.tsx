import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { useShareIntent } from 'expo-share-intent';
import { Button, Card, text } from './components/ui';
import { colors } from './components/theme';
import { APP_NAME, CREDIT_LINE } from './config/credits';
import { languageName } from './config/languages';
import SettingsScreen from './SettingsScreen';
import { chooseImage, fromShared, pasteImage, takePhoto, UserMessage, type PickedImage } from './services/images';
import { loadHistory, preview, saveScan, deleteScan, type Scan } from './services/history';
import { onDeviceAvailable, recognizeInCloud, recognizeOnDevice, type OcrOutcome } from './services/ocr';
import { DEFAULT_SETTINGS, getCloudKey, loadSettings, type Settings } from './services/settings';

type Mode = 'home' | 'result' | 'settings';

/** Textly – created by Jeeson Augustine, co-authored with Claude (Anthropic). */
export default function MainScreen() {
  const [mode, setMode] = useState<Mode>('home');
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [cloudKey, setCloudKeyState] = useState<string | null>(null);
  const [history, setHistory] = useState<Scan[]>([]);

  const [image, setImage] = useState<PickedImage | null>(null);
  const [scanId, setScanId] = useState('');
  const [value, setValue] = useState('');
  const [outcome, setOutcome] = useState<OcrOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [ready, setReady] = useState(false);
  useEffect(() => {
    Promise.all([loadSettings(), getCloudKey(), loadHistory()]).then(([s, key, h]) => {
      setSettings(s);
      setCloudKeyState(key);
      setHistory(h);
      setReady(true);
    });
  }, []);

  // "Share to Textly" from Google Lens, Photos, Files… (needs a native build; off in Expo Go).
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent({ disabled: !onDeviceAvailable() });
  useEffect(() => {
    if (!ready || !hasShareIntent) return;
    const img = shareIntent.files?.[0] ? fromShared(shareIntent.files[0]) : null;
    resetShareIntent();
    if (!img) {
      Alert.alert(APP_NAME, 'Textly can read shared images. Share a photo or screenshot to Textly.');
      return;
    }
    setImage(img);
    setValue('');
    setMode('result');
    read(img);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, hasShareIntent]);

  const goHome = useCallback(() => {
    if (mode === 'result' && scanId) {
      saveScan({ id: scanId, date: new Date().toISOString(), text: value }).then(setHistory);
    }
    setMode('home');
  }, [mode, scanId, value]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (mode === 'home') return false;
      goHome();
      return true;
    });
    return () => sub.remove();
  }, [mode, goHome]);

  async function read(img: PickedImage, forceCloud = false) {
    setBusy(true);
    setError(null);
    setOutcome(null);
    try {
      const useCloud = (forceCloud || settings.useCloud) && !!cloudKey;
      const result = useCloud
        ? await recognizeInCloud(img, cloudKey!, settings.languages)
        : await recognizeOnDevice(img, settings.languages);
      setOutcome(result);
      setValue(result.text);
      const id = String(Date.now());
      setScanId(id);
      if (result.text) {
        setHistory(await saveScan({ id, date: new Date().toISOString(), text: result.text }));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function start(source: 'camera' | 'library' | 'paste') {
    try {
      const img = source === 'camera' ? await takePhoto() : source === 'library' ? await chooseImage() : await pasteImage();
      if (!img) return;
      setImage(img);
      setValue('');
      setMode('result');
      await read(img);
    } catch (e) {
      Alert.alert(APP_NAME, e instanceof UserMessage || e instanceof Error ? e.message : String(e));
    }
  }

  async function copy() {
    await Clipboard.setStringAsync(value);
    setCopied(true);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 2000);
  }

  function openScan(s: Scan) {
    setImage(null);
    setOutcome(null);
    setError(null);
    setScanId(s.id);
    setValue(s.text);
    setMode('result');
  }

  if (mode === 'settings') {
    return (
      <SettingsScreen
        settings={settings}
        hasCloudKey={!!cloudKey}
        onChange={setSettings}
        onCloudKeyChange={setCloudKeyState}
        onHistoryCleared={() => setHistory([])}
        onClose={() => setMode('home')}
      />
    );
  }

  if (mode === 'result') {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.topBar}>
            <Pressable accessibilityRole="button" onPress={goHome} hitSlop={12}>
              <Text style={styles.link}>‹ Back</Text>
            </Pressable>
            <Text style={styles.topTitle}>{busy ? 'Reading text…' : 'Text'}</Text>
            <View style={{ width: 56 }} />
          </View>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {image && (
              <Image source={{ uri: image.uri }} style={styles.thumb} resizeMode="contain" accessibilityLabel="Scanned image" />
            )}

            {error && (
              <Card style={{ borderColor: colors.danger, borderWidth: 1 }}>
                <Text style={text.body}>{error}</Text>
              </Card>
            )}

            {!busy && outcome && !outcome.text && (
              <Card>
                <Text style={text.h2}>No text found</Text>
                <Text style={text.muted}>
                  Try again with more light, the page flat and filling the screen, and the phone held straight above it.
                  {Platform.OS === 'android' && settings.languages.length
                    ? ` Only the ${languageName(settings.languages[0])} script is on in Settings.`
                    : ''}
                </Text>
              </Card>
            )}

            <TextInput
              testID="result-text"
              style={styles.textArea}
              multiline
              editable={!busy}
              value={value}
              onChangeText={setValue}
              placeholder={busy ? 'Reading text…' : 'The text appears here. You can edit it before copying.'}
              placeholderTextColor={colors.muted}
              textAlignVertical="top"
              autoCorrect={false}
              scrollEnabled={false}
            />

            <View style={styles.row}>
              <View style={{ flex: 1, marginRight: 6 }}>
                <Button title={copied ? 'Copied ✓' : 'Copy'} onPress={copy} disabled={!value || busy} testID="copy" />
              </View>
              <View style={{ flex: 1, marginLeft: 6 }}>
                <Button
                  title="Share"
                  variant="secondary"
                  onPress={() => Share.share({ message: value })}
                  disabled={!value || busy}
                />
              </View>
            </View>

            {outcome && (
              <Text style={[text.muted, { marginTop: 12 }]}>
                Read by {outcome.engineLabel}
                {outcome.detail ? ` · ${languageName(outcome.detail)}` : ''}. Check names, numbers and handwriting before
                you use the text.
              </Text>
            )}

            {image && !busy && (
              <>
                <Button title="Read again" variant="secondary" onPress={() => read(image)} />
                {cloudKey && !settings.useCloud && (
                  <Button title="Try Google Cloud Vision (better handwriting)" variant="secondary" onPress={() => read(image, true)} />
                )}
              </>
            )}
            <Button title="New scan" variant="secondary" onPress={goHome} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={text.h1}>{APP_NAME}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => setMode('settings')} hitSlop={12}>
            <Text style={styles.link}>Settings</Text>
          </Pressable>
        </View>
        <Text style={[text.body, { marginBottom: 14 }]}>
          Photograph a document or pick an image. Textly reads the text, printed or handwritten, and makes it ready to copy.
        </Text>

        {!onDeviceAvailable() && (
          <Card style={{ borderColor: colors.warn, borderWidth: 1 }}>
            <Text style={text.body}>
              This build has no on-device text recognition (Expo Go can't run it). Install a development or store build, or
              add a Google Cloud Vision key in Settings.
            </Text>
          </Card>
        )}

        <Button title="📷  Take photo" onPress={() => start('camera')} testID="take-photo" />
        <Button title="🖼  Choose image or screenshot" variant="secondary" onPress={() => start('library')} />
        <Button title="📋  Paste image" variant="secondary" onPress={() => start('paste')} />

        <Text style={[text.muted, { marginTop: 10 }]}>
          From Google Lens, Photos or any app: tap Share and pick Textly. Or copy the image and tap Paste image.
        </Text>

        {history.length > 0 && (
          <View style={{ marginTop: 24 }}>
            <Text style={text.h2}>Recent</Text>
            {history.map((s) => (
              <Pressable
                key={s.id}
                accessibilityRole="button"
                onPress={() => openScan(s)}
                onLongPress={() =>
                  Alert.alert('Delete this scan?', preview(s.text, 60), [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => deleteScan(s.id).then(setHistory) },
                  ])
                }
                style={({ pressed }) => [styles.historyItem, pressed && { opacity: 0.6 }]}
              >
                <Text style={text.body} numberOfLines={2}>
                  {preview(s.text)}
                </Text>
                <Text style={text.muted}>{new Date(s.date).toLocaleString()}</Text>
              </Pressable>
            ))}
            <Text style={text.muted}>Kept only on this phone. Long-press to delete.</Text>
          </View>
        )}

        <Text style={[text.muted, styles.credit]}>{CREDIT_LINE}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 18, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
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
  thumb: { width: '100%', height: 160, borderRadius: 12, backgroundColor: colors.card, marginBottom: 12 },
  textArea: {
    minHeight: 260,
    backgroundColor: colors.card,
    color: colors.text,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    fontSize: 16,
    lineHeight: 23,
  },
  row: { flexDirection: 'row' },
  historyItem: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  credit: { marginTop: 28, textAlign: 'center' },
});
