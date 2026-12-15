import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const SORT_OPTIONS = [
  { key: 'recent', label: 'Newest first', icon: 'time-outline' },
  { key: 'oldest', label: 'Oldest first', icon: 'hourglass-outline' },
  { key: 'title', label: 'Name A–Z', icon: 'text-outline' },
  { key: 'titleDesc', label: 'Name Z–A', icon: 'text-outline' },
  { key: 'size', label: 'Largest first', icon: 'resize-outline' },
  { key: 'sizeAsc', label: 'Smallest first', icon: 'resize-outline' },
];

const keyFor = (uid) => `studygenius-library-prefs/${uid}`;

/** List/grid and sort choice, remembered per account on this device. */
export function useLibraryPrefs(ownerUid) {
  const [prefs, setPrefs] = useState({ viewMode: 'list', sortBy: 'recent' });

  useEffect(() => {
    if (!ownerUid) return undefined;
    let active = true;
    AsyncStorage.getItem(keyFor(ownerUid))
      .then((raw) => {
        if (!active || !raw) return;
        const saved = JSON.parse(raw);
        setPrefs({
          viewMode: saved.viewMode === 'grid' ? 'grid' : 'list',
          sortBy: SORT_OPTIONS.some((o) => o.key === saved.sortBy) ? saved.sortBy : 'recent',
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [ownerUid]);

  const update = useCallback(
    (patch) =>
      setPrefs((current) => {
        const next = { ...current, ...patch };
        if (ownerUid) AsyncStorage.setItem(keyFor(ownerUid), JSON.stringify(next)).catch(() => {});
        return next;
      }),
    [ownerUid],
  );

  return {
    viewMode: prefs.viewMode,
    sortBy: prefs.sortBy,
    setViewMode: (viewMode) => update({ viewMode }),
    setSortBy: (sortBy) => update({ sortBy }),
  };
}

export default useLibraryPrefs;
