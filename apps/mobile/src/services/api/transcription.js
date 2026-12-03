import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import { apiRequest } from './client';

async function recordingToBase64(uri) {
  if (Platform.OS !== 'web') {
    return FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  }

  const response = await fetch(uri);
  if (!response.ok) throw new Error('Could not read the microphone recording.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export async function transcribeRecording({ uri, mimeType, language }) {
  if (!uri) throw new Error('The microphone did not create a recording. Please try again.');
  try {
    const audioBase64 = await recordingToBase64(uri);
    if (!audioBase64) throw new Error('The recording was empty. Try speaking again.');

    const result = await apiRequest({
      path: '/api/ai/transcribe',
      method: 'POST',
      timeoutMs: 90000,
      body: { audioBase64, mimeType, language },
    });
    const transcript = typeof result?.transcript === 'string' ? result.transcript.trim() : '';
    if (!transcript) throw new Error('No speech was detected. Try speaking closer to the microphone.');
    return transcript;
  } finally {
    if (Platform.OS === 'web' && uri.startsWith('blob:')) {
      URL.revokeObjectURL(uri);
    } else {
      await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    }
  }
}

export default { transcribeRecording };
