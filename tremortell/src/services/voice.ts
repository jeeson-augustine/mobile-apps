import { useCallback, useEffect, useState } from 'react';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';

/** Voice notes are capped so they stay small enough to send over a weak network. */
export const MAX_VOICE_SECONDS = 120;

export type VoiceNote = { uri: string; seconds: number };

/** Moves a finished recording from the cache to the app's documents so it survives cleanup. */
function keep(uri: string, id: string): string {
  try {
    const dir = new Directory(Paths.document, 'voice');
    if (!dir.exists) dir.create();
    const ext = uri.split('.').pop() || 'm4a';
    const dest = new File(dir, `${id}.${ext}`);
    if (dest.exists) dest.delete();
    new File(uri).copy(dest);
    return dest.uri;
  } catch {
    return uri;
  }
}

export function deleteVoice(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}

/** Record, stop, replay and discard one voice message. */
export function useVoiceNote(reportId: string) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [note, setNote] = useState<VoiceNote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const player = useAudioPlayer(note?.uri ?? null);
  const playing = useAudioPlayerStatus(player).playing;

  const start = useCallback(async () => {
    setError(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setError('Microphone access is off. You can allow it in the phone settings.');
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record({ forDuration: MAX_VOICE_SECONDS });
  }, [recorder]);

  const stop = useCallback(async () => {
    const seconds = Math.round((recorder.getStatus().durationMillis ?? 0) / 1000);
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (recorder.uri) setNote({ uri: keep(recorder.uri, reportId), seconds: Math.max(1, seconds) });
  }, [recorder, reportId]);

  // The recorder stops by itself at MAX_VOICE_SECONDS; pick up the file then too.
  const [wasRecording, setWasRecording] = useState(false);
  useEffect(() => {
    if (wasRecording && !state.isRecording && recorder.uri && !note) {
      setNote({ uri: keep(recorder.uri, reportId), seconds: Math.round(state.durationMillis / 1000) || MAX_VOICE_SECONDS });
    }
    setWasRecording(state.isRecording);
  }, [state.isRecording]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = useCallback(() => {
    if (playing) {
      player.pause();
    } else {
      player.seekTo(0);
      player.play();
    }
  }, [player, playing]);

  const discard = useCallback(() => {
    if (note) deleteVoice(note.uri);
    setNote(null);
  }, [note]);

  return {
    recording: state.isRecording,
    elapsed: Math.floor(state.durationMillis / 1000),
    note,
    error,
    playing,
    start,
    stop,
    play,
    discard,
  };
}
