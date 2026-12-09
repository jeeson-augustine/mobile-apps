import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_NAME, CREDIT_LINE } from './config/credits';
import { agenciesFor, hasNationalAgency, nationalAgencySearchUrl } from './config/agencies';
import { EMERGENCY_FROM_LEVEL, INTENSITIES, IntensityLevel, OBSERVATIONS, SITUATIONS } from './config/intensity';
import { Button, Card, Chip, text } from './components/ui';
import { colors } from './components/theme';
import EmergencyScreen, { NOT_A_REPLACEMENT } from './EmergencyScreen';
import { loadReports, saveReport, SavedReport } from './services/history';
import { describePlace, deviceLanguage, deviceRegion, Place, quickPosition } from './services/location';
import { findRecentEvents, pickLikelyEvent } from './services/quakes';
import { buildReportText, FeltReport, formatTimes } from './services/reportText';
import { openAgencyForm, openLink, shareText, shareVoice } from './services/send';
import { MAX_VOICE_SECONDS, useVoiceNote } from './services/voice';

type Stage = 'home' | 'report';

function newReport(): FeltReport {
  const now = Date.now();
  return { id: `r${now}`, feltAt: now, place: null, observations: [], note: '' };
}

const URGENT_OBSERVATIONS = ['Someone injured', 'Building damaged'];

export default function ReportFlow() {
  const insets = useSafeAreaInsets();
  const [stage, setStage] = useState<Stage>('home');
  const [emergency, setEmergency] = useState(false);
  const [report, setReport] = useState<FeltReport>(newReport);
  const [sentTo, setSentTo] = useState<string[]>([]);
  const [locating, setLocating] = useState(false);
  const [matching, setMatching] = useState(false);
  const [history, setHistory] = useState<SavedReport[]>([]);
  const lastPlace = useRef<Place | null>(null);

  useEffect(() => {
    loadReports().then(setHistory);
  }, [stage]);

  const update = (patch: Partial<FeltReport>) => setReport((r) => ({ ...r, ...patch }));

  const matchEvent = useCallback(async (p: Place, feltAt: number) => {
    setMatching(true);
    try {
      const events = await findRecentEvents(p.lat, p.lng, feltAt);
      const event = pickLikelyEvent(events, p.lat, p.lng, feltAt);
      if (event) setReport((r) => (r.feltAt === feltAt ? { ...r, event } : r));
    } finally {
      setMatching(false);
    }
  }, []);

  const locate = useCallback(
    async (feltAt: number) => {
      setLocating(true);
      try {
        const p = await quickPosition((pos) => {
          setReport((r) => (r.feltAt === feltAt ? { ...r, place: { ...r.place, ...pos } } : r));
        });
        if (!p) return;
        const described = await describePlace(p);
        lastPlace.current = described;
        setReport((r) => (r.feltAt === feltAt ? { ...r, place: described } : r));
        matchEvent(described, feltAt);
      } finally {
        setLocating(false);
      }
    },
    [matchEvent],
  );

  function start() {
    // The time is taken at the tap, before anything else, so it is as close to the shaking as possible.
    const r = newReport();
    setReport(r);
    setSentTo([]);
    setStage('report');
    locate(r.feltAt);
  }

  const countryCode = report.place?.countryCode ?? lastPlace.current?.countryCode ?? deviceRegion();

  if (emergency) {
    return (
      <EmergencyScreen
        countryCode={countryCode}
        place={report.place ?? lastPlace.current}
        feltAt={stage === 'report' ? report.feltAt : Date.now()}
        onClose={() => setEmergency(false)}
      />
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 18, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30 }}
      keyboardShouldPersistTaps="handled"
    >
      {stage === 'home' ? (
        <Home history={history} onFelt={start} onEmergency={() => setEmergency(true)} />
      ) : (
        <ReportScreen
          report={report}
          update={update}
          countryCode={countryCode}
          locating={locating}
          matching={matching}
          sentTo={sentTo}
          onSent={async (id) => {
            const next = sentTo.includes(id) ? sentTo : [...sentTo, id];
            setSentTo(next);
            await saveReport({ ...report, sentTo: next });
          }}
          onRetryMatch={() => report.place && matchEvent(report.place, report.feltAt)}
          onEmergency={() => setEmergency(true)}
          onDone={async () => {
            await saveReport({ ...report, sentTo });
            setStage('home');
          }}
        />
      )}
      <Text style={[text.muted, { textAlign: 'center', marginTop: 24 }]}>{CREDIT_LINE}</Text>
    </ScrollView>
  );
}

function Home({ history, onFelt, onEmergency }: { history: SavedReport[]; onFelt: () => void; onEmergency: () => void }) {
  return (
    <View>
      <Text style={text.h1}>{APP_NAME}</Text>
      <Text style={[text.muted, { marginBottom: 22 }]}>Felt an earthquake? Tell the experts in seconds.</Text>

      <Pressable
        testID="felt-button"
        accessibilityRole="button"
        accessibilityLabel="I feel an earthquake"
        onPress={onFelt}
        style={({ pressed }) => [styles.bigButton, pressed && { opacity: 0.8 }]}
      >
        <Text style={styles.bigEmoji}>〰️</Text>
        <Text style={styles.bigText}>I feel an earthquake</Text>
        <Text style={styles.bigSub}>Records the time and place now</Text>
      </Pressable>

      <Button testID="emergency-button" title="🆘  Emergency: call for help" variant="danger" onPress={onEmergency} />
      <Text style={[text.muted, { marginTop: 8 }]}>{NOT_A_REPLACEMENT}</Text>

      <Card style={{ marginTop: 18 }}>
        <Text style={text.h2}>How it works</Text>
        <Text style={text.body}>
          1. Tap the button while or right after you feel shaking.{'\n'}2. Say how strong it was; add a voice message if
          you like.{'\n'}3. Send it to the official seismology service for where you are: SED in Switzerland, USGS "Did
          You Feel It?", EMSC, and national services such as INGV, BGS or GeoNet.
        </Text>
      </Card>

      {history.length > 0 && (
        <Card>
          <Text style={text.h2}>Your reports</Text>
          {history.slice(0, 5).map((h) => (
            <Text key={h.id} style={[text.muted, { marginBottom: 6 }]}>
              {formatTimes(h.feltAt).local}
              {h.place?.city ? ` · ${h.place.city}` : ''}
              {h.intensity ? ` · ${INTENSITIES.find((i) => i.level === h.intensity)?.roman}` : ''}
              {h.sentTo.length ? ` · sent to ${h.sentTo.length}` : ' · not sent'}
            </Text>
          ))}
        </Card>
      )}
    </View>
  );
}

function ReportScreen({
  report,
  update,
  countryCode,
  locating,
  matching,
  sentTo,
  onSent,
  onRetryMatch,
  onEmergency,
  onDone,
}: {
  report: FeltReport;
  update: (p: Partial<FeltReport>) => void;
  countryCode?: string;
  locating: boolean;
  matching: boolean;
  sentTo: string[];
  onSent: (id: string) => void;
  onRetryMatch: () => void;
  onEmergency: () => void;
  onDone: () => void;
}) {
  const voice = useVoiceNote(report.id);
  useEffect(() => {
    update({ voiceUri: voice.note?.uri, voiceSeconds: voice.note?.seconds });
  }, [voice.note]); // eslint-disable-line react-hooks/exhaustive-deps

  const urgent =
    (report.intensity ?? 0) >= EMERGENCY_FROM_LEVEL || report.observations.some((o) => URGENT_OBSERVATIONS.includes(o));
  const reportText = buildReportText(report);
  const agencies = agenciesFor({
    countryCode,
    language: deviceLanguage(),
    usgsEventId: report.event?.source === 'USGS' ? report.event.id : undefined,
  });
  const p = report.place;

  function toggle(o: string) {
    update({
      observations: report.observations.includes(o)
        ? report.observations.filter((x) => x !== o)
        : [...report.observations, o],
    });
  }

  async function send(id: string, url: string) {
    await openAgencyForm(url, reportText);
    onSent(id);
  }

  return (
    <View>
      <Text style={text.h1}>Felt report</Text>
      <Text style={[text.muted, { marginBottom: 12 }]}>Felt at {formatTimes(report.feltAt).local}</Text>

      {urgent && (
        <Pressable onPress={onEmergency} style={styles.urgent} accessibilityRole="button">
          <Text style={styles.urgentText}>Strong shaking or people hurt? Tap here to call emergency services first.</Text>
        </Pressable>
      )}

      <Card>
        <Text style={text.h2}>📍 Where</Text>
        {p ? (
          <>
            {p.label ? <Text style={text.body}>{p.label}</Text> : null}
            <Text style={text.muted}>
              {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
              {p.accuracyM ? ` · ±${Math.round(p.accuracyM)} m` : ''}
            </Text>
          </>
        ) : (
          <Text style={text.muted}>
            {locating ? 'Finding your position…' : 'Position not available. Allow location in the phone settings, or type the town in the notes.'}
          </Text>
        )}
        {report.event ? (
          <Text style={[text.muted, { marginTop: 8, color: colors.ok }]}>
            Likely event: M{report.event.magnitude.toFixed(1)} {report.event.place} ({report.event.source})
          </Text>
        ) : p ? (
          <Pressable onPress={onRetryMatch} disabled={matching}>
            <Text style={[text.muted, { marginTop: 8 }]}>
              {matching ? 'Checking USGS and EMSC for the event…' : 'Not listed by USGS/EMSC yet (that is normal in the first minutes). Tap to check again.'}
            </Text>
          </Pressable>
        ) : null}
      </Card>

      <Card>
        <Text style={text.h2}>How strong was it?</Text>
        {INTENSITIES.map((i) => {
          const selected = report.intensity === i.level;
          return (
            <Pressable
              key={i.level}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => update({ intensity: i.level as IntensityLevel })}
              style={[styles.level, selected && styles.levelSelected]}
            >
              <Text style={[styles.roman, selected && { color: colors.accentText }]}>{i.roman}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.levelLabel, selected && { color: colors.accentText }]}>{i.label}</Text>
                <Text style={[styles.levelFelt, selected && { color: colors.accentText }]}>{i.felt}</Text>
              </View>
            </Pressable>
          );
        })}
        <Text style={[text.muted, { marginTop: 6 }]}>European Macroseismic Scale (EMS-98); about equal to Modified Mercalli (MMI).</Text>
      </Card>

      <Card>
        <Text style={text.h2}>Where were you?</Text>
        <View style={styles.wrap}>
          {SITUATIONS.map((s) => (
            <Chip key={s} label={s} selected={report.situation === s} onPress={() => update({ situation: s })} />
          ))}
        </View>
        <Text style={[text.h2, { marginTop: 8 }]}>What did you notice?</Text>
        <View style={styles.wrap}>
          {OBSERVATIONS.map((o) => (
            <Chip key={o} label={o} selected={report.observations.includes(o)} onPress={() => toggle(o)} />
          ))}
        </View>
        <TextInput
          style={styles.input}
          placeholder="Notes (optional): duration, sounds, damage…"
          placeholderTextColor={colors.muted}
          multiline
          value={report.note}
          onChangeText={(note) => update({ note })}
        />
      </Card>

      <Card>
        <Text style={text.h2}>🎙 Voice message (optional)</Text>
        <Text style={text.muted}>
          Up to {MAX_VOICE_SECONDS / 60} minutes. Stays on your phone; you choose who gets it. The agencies' forms take text
          only, so the voice message is for family, helpers or a local authority that asks for it.
        </Text>
        {voice.recording ? (
          <Button title={`⏹  Stop recording (${voice.elapsed}s)`} variant="danger" onPress={voice.stop} />
        ) : voice.note ? (
          <>
            <Button title={voice.playing ? '⏸  Pause' : `▶️  Listen (${voice.note.seconds}s)`} variant="secondary" onPress={voice.play} />
            <Button title="📤  Send voice message…" variant="secondary" onPress={() => shareVoice(voice.note!.uri)} />
            <Button title="Delete and record again" variant="secondary" onPress={voice.discard} />
          </>
        ) : (
          <Button title="🎙  Record" variant="secondary" onPress={voice.start} />
        )}
        {voice.error ? <Text style={[text.muted, { color: colors.warn }]}>{voice.error}</Text> : null}
      </Card>

      <Card>
        <Text style={text.h2}>Send to the authority</Text>
        <Text style={text.muted}>
          Opens the agency's official form. Your report is copied: paste it in the comments field, and answer their
          questions. Each report helps them map the shaking within minutes.
        </Text>
        {agencies.map(({ agency, role, url }, idx) => (
          <View key={agency.id} style={{ marginTop: 10 }}>
            <Button
              testID={`agency-${agency.id}`}
              title={`${sentTo.includes(agency.id) ? '✓ ' : ''}${agency.name}`}
              variant={idx === 0 ? 'primary' : 'secondary'}
              onPress={() => send(agency.id, url)}
            />
            <Text style={[text.muted, { marginTop: 4 }]}>
              {role === 'national' ? 'National service. ' : 'International. '}
              {agency.how}
            </Text>
          </View>
        ))}
        {!hasNationalAgency(countryCode) && (
          <View style={{ marginTop: 10 }}>
            <Button
              title={`🔎  Find ${report.place?.country ?? 'your country'}'s seismology service`}
              variant="secondary"
              onPress={() => openLink(nationalAgencySearchUrl(report.place?.country ?? countryCode ?? 'national'))}
            />
            <Text style={[text.muted, { marginTop: 4 }]}>
              No checked national form for this country yet. EMSC and USGS above pass felt reports to regional
              networks.
            </Text>
          </View>
        )}
        <Button title="Share report text…" variant="secondary" onPress={() => shareText(reportText)} />
      </Card>

      <Button testID="emergency-from-report" title="🆘  Emergency: call for help" variant="danger" onPress={onEmergency} />
      <Button
        title="Done"
        variant="secondary"
        onPress={() => {
          if (sentTo.length === 0) {
            Alert.alert('Not sent yet', 'Your report is saved on this phone but no agency has it yet.', [
              { text: 'Keep editing', style: 'cancel' },
              { text: 'Finish anyway', onPress: onDone },
            ]);
          } else {
            onDone();
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bigButton: {
    backgroundColor: colors.accent,
    borderRadius: 28,
    paddingVertical: 38,
    alignItems: 'center',
    marginBottom: 8,
  },
  bigEmoji: { fontSize: 40 },
  bigText: { color: colors.accentText, fontSize: 24, fontWeight: '800', marginTop: 6 },
  bigSub: { color: colors.accentText, fontSize: 13, marginTop: 4, opacity: 0.8 },
  urgent: { backgroundColor: colors.danger, borderRadius: 14, padding: 14, marginBottom: 14 },
  urgentText: { color: colors.dangerText, fontWeight: '700', fontSize: 15 },
  level: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    marginTop: 8,
  },
  levelSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  roman: { color: colors.accent, fontSize: 20, fontWeight: '800', width: 46 },
  levelLabel: { color: colors.text, fontSize: 15, fontWeight: '700' },
  levelFelt: { color: colors.muted, fontSize: 13 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  input: {
    backgroundColor: colors.cardAlt,
    color: colors.text,
    borderRadius: 12,
    padding: 12,
    minHeight: 70,
    marginTop: 8,
    textAlignVertical: 'top',
  },
});
