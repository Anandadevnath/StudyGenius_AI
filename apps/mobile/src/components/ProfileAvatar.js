import { useEffect } from 'react';
import { Image, Pressable, StyleSheet, Text as NativeText, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { useAuthStore } from '../stores/authStore';
import { useProfileSettingsStore } from '../stores/profileSettingsStore';
import { useTheme } from '../theme/ThemeProvider';

export function ProfileAvatar({ size = 40, editable = false, busy = false, onPress }) {
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const ownerUid = useProfileSettingsStore((state) => state.ownerUid);
  const avatarData = useProfileSettingsStore((state) => state.avatarData);
  const avatarAccent = useProfileSettingsStore((state) => state.avatarAccent);
  const load = useProfileSettingsStore((state) => state.load);
  const reset = useProfileSettingsStore((state) => state.reset);

  useEffect(() => {
    if (user?.uid) {
      load(user.uid);
    } else {
      reset();
    }
  }, [user?.uid, load, reset]);

  const accents = {
    primary: { background: colors.primarySoft, foreground: colors.primary },
    violet: { background: colors.aiHighlightSoft, foreground: colors.aiHighlight },
    cyan: { background: colors.aiAccentSoft, foreground: colors.aiAccent },
    green: { background: colors.successSoft, foreground: colors.success },
  };
  const accent = accents[avatarAccent] ?? accents.primary;
  const currentAvatar = ownerUid === user?.uid ? avatarData : null;
  const ringWidth = Math.max(2, Math.round(size * 0.06));
  const innerSize = size - ringWidth * 2;
  const avatarStyle = [
    styles.avatar,
    { width: size, height: size, borderRadius: size / 2, backgroundColor: accent.foreground, padding: ringWidth },
  ];

  const content = (
    <View style={[styles.inner, { width: innerSize, height: innerSize, borderRadius: innerSize / 2, backgroundColor: accent.background }]}>
      {currentAvatar ? (
        <Image
          source={{ uri: currentAvatar }}
          style={[styles.image, { width: innerSize, height: innerSize, borderRadius: innerSize / 2 }]}
          accessibilityLabel="Profile photo"
        />
      ) : (
        <NativeText style={[styles.initials, { color: accent.foreground, fontSize: size * 0.36 }]}>SG</NativeText>
      )}
    </View>
  );

  if (!editable || !onPress) {
    return <View style={avatarStyle} accessibilityLabel="StudyGenius profile avatar">{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Change profile photo"
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [avatarStyle, { opacity: pressed ? 0.82 : 1 }]}
    >
      {content}
      <View style={[styles.editBadge, { width: Math.max(22, size * 0.34), height: Math.max(22, size * 0.34), borderRadius: size / 2, backgroundColor: colors.primary }]}>
        {busy ? <View style={styles.busyDot} /> : <Ionicons name="camera" size={size * 0.2} color="#FFFFFF" />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  inner: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  image: { position: 'absolute' },
  initials: { fontWeight: '700' },
  editBadge: {
    position: 'absolute',
    right: -2,
    bottom: -1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  busyDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
});

export default ProfileAvatar;
