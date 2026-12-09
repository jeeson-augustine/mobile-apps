import { useCallback, useState } from 'react';
import { Alert, Image, Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_NAME, CREDIT_LINE } from './config/credits';
import { Button, Card, Chip, text } from './components/ui';
import { SpotMap } from './components/SpotMap';
import { colors } from './components/theme';
import { gatherLocationFacts } from './services/geo';
import { CapturedPhoto, currentPosition, pickPhoto, takePhoto } from './services/photo';
import { DAMAGE_TYPES, DamageType, recognise, Recognition } from './services/recognition';
import { decideAuthority, LocationFacts, ReportChannel, RoadOwner } from './services/resolveAuthority';
import { placeLabel, ReportDraft } from './services/reportText';
import { openInGoogleMaps, openSearch, openWebForm, sendEmail } from './services/send';
import { finderAvailable, findAuthorityOnline } from './services/finder';
import { scanOfficialSite } from './services/siteScan';

type Stage = 'home' | 'working' | 'review' | 'done';

const CHANNEL_ICONS: Record<ReportChannel['kind'], string> = {
  webform: '🌐',
  email: '✉️',
  platform: '📮',
  website: '🏛️',
  search: '🔎',
};

const OWNER_LABELS: Record<Exclude<RoadOwner, 'unknown'>, string> = {
  national: 'National road',
  cantonal: 'Cantonal road',
  city: 'City road',
  municipal: 'Local road',
};

export default function ReportFlow() {
  const insets = useSafeAreaInsets();
  const [stage, setStage] = useState<Stage>('home');
  const [status, setStatus] = useState('');
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [facts, setFacts] = useState<(LocationFacts & { warnings: string[] }) | null>(null);
  const [recognition, setRecognition] = useState<Recognition | null>(null);
  const [damage, setDamage] = useState<DamageType>('pothole');
  const [note, setNote] = useState('');
  const [name, setName] = useState('');
  const [emailTo, setEmailTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [doneMessage, setDoneMessage] = useState('');
  const [searching, setSearching] = useState(false);
  const [scanning, setScanning] = useState(false);

  const resolved = facts ? decideAuthority(facts) : null;

  const locate = useCallback(async (lat: number, lng: number, override?: LocationFacts['ownerOverride']) => {
    setStatus('Finding who looks after this road…');
    const f = await gatherLocationFacts(lat, lng);
    const withOverride = { ...f, ownerOverride: override };
    setFacts(withOverride);
    if (!decideAuthority(withOverride).verified) {
      // Not in the checked directory: look further in the background.
      // 1) free, on the phone: scan the town's official website; 2) optional: Claude web search.
      if (f.officialWebsite) scanSite(withOverride, f.officialWebsite);
      if (finderAvailable()) searchOnline(withOverride);
    }
  }, []);

  async function scanSite(base: LocationFacts, site: string) {
    setScanning(true);
    try {
      const siteScan = await scanOfficialSite(site);
      setFacts((cur) => (cur && cur.lat === base.lat && cur.lng === base.lng ? { ...cur, siteScan } : cur));
    } catch {
      // The website could not be read; the other channels still work.
    } finally {
      setScanning(false);
    }
  }

  async function searchOnline(base: LocationFacts & { warnings: string[] }) {
    setSearching(true);
    try {
      const online = await findAuthorityOnline(base);
      setFacts((cur) => (cur && cur.lat === base.lat && cur.lng === base.lng ? { ...cur, online, ownerOverride: undefined } : cur));
    } catch (e) {
      setFacts((cur) =>
        cur && cur.lat === base.lat && cur.lng === base.lng
          ? { ...cur, warnings: [...cur.warnings, `Online search failed: ${e instanceof Error ? e.message : String(e)}`] }
          : cur,
      );
    } finally {
      setSearching(false);
    }
  }

  const start = useCallback(
    async (source: 'camera' | 'library') => {
      try {
        const p = source === 'camera' ? await takePhoto() : await pickPhoto();
        if (!p) return;
        setStage('working');
        setStatus('Looking at the photo on your phone…');
        let pos = p.position;
        if (!pos) {
          pos = await currentPosition();
          if (!pos) throw new Error('No GPS position. Turn on location, or pick a photo that has a location.');
          Alert.alert('No location in photo', 'The photo has no GPS data, so your current position is used. Drag the pin if needed.');
        }
        const [rec] = await Promise.all([recognise(p.uri), locate(pos.lat, pos.lng)]);
        setPhoto({ ...p, position: pos, positionSource: p.position ? p.positionSource : 'device' });
        setRecognition(rec);
        setDamage(rec.suggested);
        setStage('review');
      } catch (e) {
        setStage('home');
        Alert.alert('Something went wrong', e instanceof Error ? e.message : String(e));
      }
    },
    [locate],
  );

  const draft = (): ReportDraft | null =>
    facts && resolved && photo
      ? {
          facts,
          resolved,
          damage,
          note,
          takenAt: photo.takenAt,
          positionSource: photo.positionSource,
          accuracyM: photo.accuracyM,
          reporterName: name,
        }
      : null;

  const runChannel = async (c: ReportChannel) => {
    const d = draft();
    if (!d || !photo) return;
    setBusy(true);
    try {
      if (c.kind === 'email') {
        const to = c.target;
        const r = await sendEmail(d, to, photo.uri);
        if (r === 'sent' || r === 'opened' || r === 'saved') {
          setDoneMessage(
            r === 'sent' ? `Report emailed to ${to}.` : r === 'saved' ? 'Report saved as an email draft.' : `Your mail app is open with the report to ${to}. Press Send there.`,
          );
          setStage('done');
        } else if (r === 'unavailable') {
          Alert.alert('No mail app', 'Set up a mail account on this phone, or use the online search to find the authority’s form.');
        }
      } else if (c.kind === 'webform') {
        await openWebForm(d, c.target, photo.uri);
        setDoneMessage('The official form opened at the photo spot. The report text is on your clipboard and the photo is in your gallery, ready to attach.');
        setStage('done');
      } else if (c.kind === 'platform') {
        await openWebForm(d, c.target, photo.uri);
        setDoneMessage('The reporting platform opened at the photo spot. The report text is on your clipboard and the photo is in your gallery, ready to attach.');
        setStage('done');
      } else {
        await openSearch(c.target);
      }
    } catch (e) {
      Alert.alert('Could not open', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setStage('home');
    setPhoto(null);
    setFacts(null);
    setRecognition(null);
    setNote('');
    setDoneMessage('');
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 }}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={text.h1}>{APP_NAME}</Text>
      <Text style={[text.muted, { marginBottom: 20 }]}>{CREDIT_LINE}</Text>

      {stage === 'home' && (
        <>
          <Card>
            <Text style={text.h2}>Spotted a pothole?</Text>
            <Text style={text.body}>
              Snap it, anywhere in the world. RoadPulse reads where you are, works out who maintains that road (town,
              region or national roads agency), finds their official reporting channel online, and gets your report to
              them by email or their own form.
            </Text>
          </Card>
          <Button testID="snap" title="📸  Snap road damage" onPress={() => start('camera')} />
          <Button title="Choose a photo with location" variant="secondary" onPress={() => start('library')} />
          <Text style={[text.muted, { marginTop: 18 }]}>
            Passengers only. Never use your phone while driving. For immediate danger call the local emergency number
            (112 in Europe, 117 police in Switzerland).
          </Text>
        </>
      )}

      {stage === 'working' && (
        <Card>
          <Text style={text.body}>{status}</Text>
        </Card>
      )}

      {stage === 'review' && photo && facts && resolved && (
        <>
          <Card>
            <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" accessibilityLabel="Damage photo" />
            <Text style={[text.h2, { marginTop: 12 }]}>{placeLabel(facts)}</Text>
            <Text style={text.muted}>
              {facts.lat.toFixed(6)}, {facts.lng.toFixed(6)} ·{' '}
              {photo.positionSource === 'photo' ? 'from photo GPS' : `from phone GPS${photo.accuracyM ? ` ±${Math.round(photo.accuracyM)} m` : ''}`}
            </Text>
            <SpotMap lat={facts.lat} lng={facts.lng} onMove={(lat, lng) => locate(lat, lng, facts.ownerOverride)} />
            {facts.warnings.map((w) => (
              <Text key={w} style={[text.muted, { color: colors.warn, marginTop: 6 }]}>
                {w}
              </Text>
            ))}
          </Card>

          <Card>
            <Text style={text.h2}>What is damaged?</Text>
            {recognition?.available && (
              <Text style={[text.muted, { marginBottom: 8 }]}>
                {recognition.isRoadScene
                  ? `On-device check: looks like a road (${recognition.labels.slice(0, 3).map((l) => l.text).join(', ')}).`
                  : 'On-device check: this may not show a road. Please make sure the damage is visible.'}
              </Text>
            )}
            <View style={styles.wrap}>
              {DAMAGE_TYPES.map((t) => (
                <Chip key={t.id} label={t.en} selected={damage === t.id} onPress={() => setDamage(t.id)} />
              ))}
            </View>
            <TextInput
              style={styles.input}
              placeholder="Optional note, e.g. right lane, about 30 cm wide"
              placeholderTextColor={colors.muted}
              value={note}
              onChangeText={setNote}
              multiline
            />
            <TextInput
              style={styles.input}
              placeholder="Your name (optional)"
              placeholderTextColor={colors.muted}
              value={name}
              onChangeText={setName}
            />
          </Card>

          <Card>
            <Text style={text.muted}>RESPONSIBLE AUTHORITY</Text>
            <Text style={[text.h2, { marginTop: 4 }]}>{resolved.authority.name}</Text>
            <Text style={text.body}>{resolved.reasoning}</Text>
            {resolved.authority.phone && (
              <Text style={[text.muted, { marginTop: 6 }]} onPress={() => Linking.openURL(`tel:${resolved.authority.phone}`)}>
                ☎ {resolved.authority.phone}
              </Text>
            )}
            <Text style={[text.muted, { marginTop: 10 }]}>Not right? Choose the road type:</Text>
            <View style={[styles.wrap, { marginTop: 6 }]}>
              {(Object.keys(OWNER_LABELS) as (keyof typeof OWNER_LABELS)[]).map((o) => (
                <Chip
                  key={o}
                  label={OWNER_LABELS[o]}
                  selected={resolved.owner === o}
                  onPress={() => {
                    setFacts({ ...facts, ownerOverride: o });
                  }}
                />
              ))}
            </View>
            {scanning && <Text style={[text.muted, { marginTop: 8 }]}>Reading the town’s official website for a reporting page…</Text>}
            {facts.siteScan && !scanning && (
              <Text style={[text.muted, { marginTop: 8 }]}>
                Checked {facts.siteScan.pagesScanned} pages of {facts.siteScan.site.replace(/^https:\/\/(www\.)?/, '').split('/')[0]}
                {facts.siteScan.reportLinks.length || facts.siteScan.emails.length ? ' and added what it offers below.' : ': no reporting page found.'}
              </Text>
            )}
            {resolved.sources.length > 0 && (
              <Text style={[text.muted, { marginTop: 8 }]}>
                Sources:{' '}
                {resolved.sources.map((u, i) => (
                  <Text key={u} style={{ textDecorationLine: 'underline' }} onPress={() => openSearch(u)}>
                    {i > 0 ? ', ' : ''}
                    {u.replace(/^https:\/\/(www\.)?/, '').split('/')[0]}
                  </Text>
                ))}
              </Text>
            )}
            {!resolved.verified && finderAvailable() && (
              <Button
                title={searching ? 'Searching the web for the authority…' : facts.online ? '🔁  Search online again' : '🌍  Find the authority online'}
                variant="secondary"
                busy={searching}
                onPress={() => searchOnline({ ...facts, online: undefined })}
              />
            )}
            {!resolved.verified && (
              <TextInput
                style={styles.input}
                placeholder="Found another email? Type it here"
                placeholderTextColor={colors.muted}
                value={emailTo}
                onChangeText={setEmailTo}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            )}
          </Card>

          {resolved.channels.map((c) => (
            <Button
              key={c.kind + c.target}
              title={`${CHANNEL_ICONS[c.kind]}  ${c.label}`}
              variant={c === resolved.channels[0] ? 'primary' : 'secondary'}
              busy={busy && c === resolved.channels[0]}
              onPress={() => runChannel(c)}
            />
          ))}
          {/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTo.trim()) && (
            <Button
              title={`✉️  Email ${emailTo.trim()}`}
              variant="secondary"
              onPress={() => runChannel({ kind: 'email', label: 'Email', target: emailTo.trim() })}
            />
          )}
          <Button
            title="📍  Also flag it on Google Maps"
            variant="secondary"
            onPress={async () => {
              const d = draft();
              if (!d) return;
              await openInGoogleMaps(d);
              Alert.alert(
                'Google Maps opened',
                'The report text is on your clipboard. In Google Maps, tap the spot, then "Suggest an edit" or, while navigating, "Report" to add a road issue. Google offers no way for apps to post this directly.',
              );
            }}
          />
          <Button title="Start over" variant="secondary" onPress={reset} />
        </>
      )}

      {stage === 'done' && (
        <>
          <Card>
            <Text style={text.h2}>Thanks for helping fix the road 🙌</Text>
            <Text style={text.body}>{doneMessage}</Text>
          </Card>
          <Button
            title="📍  Also flag it on Google Maps"
            variant="secondary"
            onPress={() => {
              const d = draft();
              if (d) openInGoogleMaps(d);
            }}
          />
          <Button title="Report another" onPress={reset} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', height: 220, borderRadius: 12, backgroundColor: colors.cardAlt },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    color: colors.text,
    padding: 12,
    marginTop: 10,
    fontSize: 15,
  },
});
