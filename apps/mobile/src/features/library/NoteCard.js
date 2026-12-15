import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';

export function NoteCard({
  note,
  onDelete,
  onAction,
  onRename,
  onToggleBookmark,
  bookmarked = false,
  compact = false,
}) {
  const theme = useTheme();
  const { colors } = theme;
  const [thumbFailed, setThumbFailed] = useState(false);

  const titleBlock = (
    <View style={styles.titleBlock}>
      <Text variant="title" color={colors.textHeading} numberOfLines={compact ? 2 : 1}>
        {note.title}
      </Text>
      <Text variant="labelSm" color={colors.textMuted} numberOfLines={2}>
        {note.course} • {note.meta}
      </Text>
    </View>
  );

  return (
    <Card style={[styles.base, compact && styles.compactBase]}>
      <View style={[styles.head, compact && styles.compactHead]}>
        <View style={[styles.fileIcon, { backgroundColor: colors.surfaceAlt }]}>
          {note.thumbnailUrl && !thumbFailed ? (
            <Image
              source={{ uri: note.thumbnailUrl }}
              style={styles.thumb}
              resizeMode="cover"
              accessibilityIgnoresInvertColors
              onError={() => setThumbFailed(true)}
            />
          ) : (
            <Ionicons name="document-text" size={20} color={colors.primary} />
          )}
        </View>
        {compact ? null : <View style={styles.flexTitle}>{titleBlock}</View>}
        <View style={[styles.headerActions, compact && styles.compactActions]}>
          <Pressable
            onPress={onRename ? () => onRename(note) : undefined}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Rename ${note.title}`}
          >
            <Ionicons name="pencil-outline" size={18} color={colors.textBody} />
          </Pressable>
          <Pressable
            onPress={onDelete ? () => onDelete(note) : undefined}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${note.title}`}
          >
            <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>
      {compact ? titleBlock : null}
      <View style={styles.actions}>
        <Badge label={note.badge.label} tone={note.badge.tone} />
        <View style={styles.actionRow}>
          {note.actions.map((a) => (
            <Pressable
              key={a.label}
              onPress={onAction ? () => onAction(note, a) : undefined}
              accessibilityRole="button"
              accessibilityLabel={`${a.label} ${note.title}`}
              style={[
                styles.actionPill,
                { backgroundColor: colors.primarySoft, borderRadius: theme.radii.pill },
              ]}
            >
              <Ionicons name={a.icon} size={13} color={colors.primary} />
              <Text variant="labelSm" color={colors.primary}>
                {a.label}
              </Text>
            </Pressable>
          ))}
          <Pressable
            onPress={onToggleBookmark ? () => onToggleBookmark(note) : undefined}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={bookmarked ? `Remove ${note.title} from saved` : `Save ${note.title}`}
            accessibilityState={{ selected: bookmarked }}
            style={[
              styles.bookmark,
              { backgroundColor: bookmarked ? colors.primarySoft : colors.surfaceAlt },
            ]}
          >
            <Ionicons
              name={bookmarked ? 'bookmark' : 'bookmark-outline'}
              size={14}
              color={bookmarked ? colors.primary : colors.textBody}
            />
          </Pressable>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  base: { gap: 12 },
  compactBase: { width: '48%', minHeight: 190 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  flexTitle: { flex: 1 },
  compactHead: { alignItems: 'flex-start' },
  titleBlock: { gap: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  compactActions: { paddingTop: 4 },
  fileIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumb: { width: 44, height: 44 },
  actions: { gap: 10 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  bookmark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default NoteCard;
