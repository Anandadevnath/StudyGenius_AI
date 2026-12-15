import { useAuthStore } from '../stores/authStore';
import { useProfileSettingsStore } from '../stores/profileSettingsStore';

/** One answer to "what do we call this user?" for every screen. */
export function getDisplayName({ profileName, displayName, email }) {
  return (
    profileName?.trim() || displayName?.trim() || (email ? email.split('@')[0] : '') || 'Learner'
  );
}

/** Up to two initials from a display name, e.g. "Ada Lovelace" -> "AL". */
export function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  const letters =
    parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0];
  return letters.toUpperCase();
}

export function useDisplayName() {
  const user = useAuthStore((state) => state.user);
  const profileName = useProfileSettingsStore((state) => state.profileName);
  return getDisplayName({ profileName, displayName: user?.displayName, email: user?.email });
}

export default useDisplayName;
