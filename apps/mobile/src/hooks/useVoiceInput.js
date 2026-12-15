import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Linking, Platform } from 'react-native';
import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';

import { transcribeRecording } from '../services/api/transcription';
import { pad2 } from '../utils/format';

export const MAX_RECORDING_SECONDS = 90;
const VOICE_RECORDING_OPTIONS = {
  extension: '.m4a',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  android: { extension: '.m4a', outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { extension: '.m4a', outputFormat: 'aac ', audioQuality: 32 },
  web: { mimeType: 'audio/webm', bitsPerSecond: 32000 },
};

export function useVoiceInput({ onTranscript, onError }) {
  const recorder = useAudioRecorder(VOICE_RECORDING_OPTIONS);
  const recorderState = useAudioRecorderState(recorder, 300);
  const [state, setState] = useState('idle');
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const observedRef = useRef(false);
  const activeRef = useRef(false);
  const seconds = Math.floor((recorderState.durationMillis || 0) / 1000);
  const timer = `${Math.floor(seconds / 60)}:${pad2(seconds % 60)}`;

  const finish = useCallback(async () => {
    if (activeRef.current) return;
    activeRef.current = true;
    setState('transcribing');
    try {
      if (recorder.isRecording) await recorder.stop();
      const transcript = await transcribeRecording({
        uri: recorder.uri,
        mimeType: Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4',
        language: Intl.DateTimeFormat().resolvedOptions().locale,
      });
      onTranscript(transcript);
    } catch (error) {
      onError({ title: 'Could not transcribe speech', message: error?.message || 'Try recording again.' });
    } finally {
      activeRef.current = false;
      observedRef.current = false;
      setState('idle');
    }
  }, [recorder, onTranscript, onError]);

  const toggle = useCallback(async () => {
    if (state === 'recording') {
      await finish();
      return;
    }
    if (state !== 'idle') return;
    setState('starting');
    Keyboard.dismiss();
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setState('idle');
        // Android stops showing its pop-up after repeated denials: only Settings can fix it.
        if (!permission.canAskAgain) {
          setPermissionBlocked(true);
          return;
        }
        throw new Error('Allow microphone access to record study material.');
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      observedRef.current = false;
      recorder.record({ forDuration: MAX_RECORDING_SECONDS });
      setState('recording');
    } catch (error) {
      setState('idle');
      onError({ title: 'Microphone unavailable', message: error?.message || 'Could not start recording.' });
    }
  }, [state, recorder, finish, onError]);

  useEffect(() => {
    if (recorderState.isRecording) {
      observedRef.current = true;
      return;
    }
    if (state === 'recording' && observedRef.current) finish();
  }, [recorderState.isRecording, state, finish]);

  useEffect(
    () => () => {
      if (recorder.isRecording) recorder.stop().catch(() => {});
    },
    [recorder],
  );

  const closePermission = useCallback(() => setPermissionBlocked(false), []);
  const openSettings = useCallback(() => {
    setPermissionBlocked(false);
    Linking.openSettings().catch(() => {});
  }, []);

  return { state, timer, toggle, permissionBlocked, closePermission, openSettings };
}

export default useVoiceInput;
