// Plain-language policies that describe what the app really does.
export const LAST_UPDATED = 'December 15, 2026';

export const LEGAL_DOCS = {
  terms: {
    title: 'Terms of Service',
    icon: 'document-text-outline',
    intro:
      'StudyGenius AI is a university course project (CSE 464). It is offered as is, to help you study. By creating an account you agree to these terms.',
    sections: [
      {
        heading: 'Your account',
        body: 'Keep your password private. You are responsible for what happens under your account. Give us a real email address so you can reset your password.',
      },
      {
        heading: 'Your content',
        body: 'You may upload only notes you have the right to use. Do not upload anything unlawful, harmful or private to someone else. You keep ownership of your notes.',
      },
      {
        heading: 'AI results can be wrong',
        body: 'Summaries, quizzes and study plans are written by AI and may contain mistakes. Always check them against your original material. Do not rely on them for anything important.',
      },
      {
        heading: 'Fair use',
        body: 'Do not try to break, overload or misuse the app or its AI service. We may limit how often AI features can be used.',
      },
      {
        heading: 'No guarantees',
        body: 'This is a student project, so the service may change, pause or stop at any time, and we cannot promise it will always be available or error free.',
      },
      {
        heading: 'Changes',
        body: 'We may update these terms. The date at the top shows the latest version. Continuing to use the app means you accept the update.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    icon: 'shield-checkmark-outline',
    intro:
      'This explains what StudyGenius AI collects and where it goes. We keep it to what the app needs to work.',
    sections: [
      {
        heading: 'What we collect',
        body: 'Your name and email (to sign you in), the notes and files you upload, the summaries you save, your quiz results, and your study planner sessions.',
      },
      {
        heading: 'Where it is stored',
        body: 'Your account and saved data are kept in Google Firebase and are tied to your account. Uploaded files are stored with Cloudinary. Anyone who has the link to an uploaded file can open it, so do not upload sensitive documents.',
      },
      {
        heading: 'AI processing',
        body: 'When you generate a summary, quiz, study plan or transcript, the text, files or voice recording you chose are sent to our server and then to Google Gemini to produce the result. Do not include personal or confidential information.',
      },
      {
        heading: 'On your phone',
        body: 'Your profile details, profile photo, settings and a saved copy of your data stay on this device. Study reminders are scheduled on your phone, not by a server.',
      },
      {
        heading: 'Permissions',
        body: 'The app asks for the camera, photos, microphone and notifications only when you use a feature that needs them. You can turn them off in your phone settings.',
      },
      {
        heading: 'Deleting your data',
        body: 'You can delete notes, saved summaries and planner sessions in the app. A deleted note may stay in file storage for a while. To delete your whole account, contact the project team.',
      },
      {
        heading: 'Sharing',
        body: 'We do not sell your data or use it for advertising. It is shared only with the services named above so the app can work.',
      },
    ],
  },
};
