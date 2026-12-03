'use strict';

const z = require('zod');

const TRANSCRIPTION_AUDIO_MAX_BASE64_CHARS = 1_800_000;
const SUPPORTED_AUDIO_TYPES = new Set(['audio/mp4', 'audio/webm']);

const transcriptionRequestSchema = z.object({
  audioBase64: z
    .string()
    .min(100, 'Recording is too short or empty.')
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Recording data is invalid.')
    .max(TRANSCRIPTION_AUDIO_MAX_BASE64_CHARS, 'Recording is too large. Record up to 90 seconds.'),
  mimeType: z.string().refine((type) => SUPPORTED_AUDIO_TYPES.has(type), {
    message: 'Use an MP4 or WebM audio recording.',
  }),
  language: z.string().trim().min(2).max(60).optional(),
});

module.exports = { transcriptionRequestSchema, TRANSCRIPTION_AUDIO_MAX_BASE64_CHARS };
