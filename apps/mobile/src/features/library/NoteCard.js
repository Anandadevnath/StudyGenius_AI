import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';

const KIND_ICON = { image: 'image', text: 'document-text', pdf: 'document', file: 'document-outline' };

/**
 * One note. Tap opens it, long-press starts multi-select, ⋯ opens its actions.
 * `note` is the shape from toNoteCardShape.
 */
export function NoteCard({
  note,
  bookmarked = false,
  compact = false,
  selectMode = false,
  selected = false,
  onOpen,
  onLongPress,
  onStudy,
  onMenu,
  onToggleBookmark,
}) {
  const theme = useTheme();
  const { colors } = theme;
  const [thumbFailed, setThumbFailed] = useState(false);
  const kindColor = note.kind === 'image' ? colors.aiHighlight : note.kind === 'pdf' ? colors.danger : colors.primary;

  const titleBlock = (
    <View style={styles.titleBlock}>
      <Text variant="title" color={colors.textHeading} numberOfLines={compact ? 2 : 1}>
        {note.title}
      </Text>
      <Text variant="labelSm" color={colors.textMuted} numberOfLines={compact ? 2 : 1}>
        {note.meta}
      </Text>
      {note.subject ? (
        <Text variant="labelSm" color={colors.textMuted} numberOfLines={1}>
          {note.subject}
        </Text>
      ) : null}
    </View>
  );

  const trailing = selectMode ? (
    <View
      style={[
        styles.check,
        { backgroundColor: selected ? colors.primary : 'transparent', borderColor: selected ? colors.primary : colors.border },
      ]}
    >
      {selected ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
    </View>
  ) : (
    <Pressable
      onPress={() => onMenu?.(note)}
      hitSlop={6}
      style={styles.menu}
      accessibilityRole="button"
      accessibilityLabel={`More actions for ${note.title}`}
    >
      <Ionicons name="ellipsis-horizontal" size={20} color={colors.textBody} />
    </Pressable>
  );

  return (
    <Pressable
      onPress={() => onOpen?.(note)}
      onLongPress={() => onLongPress?.(note)}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={`${note.title}. ${note.meta}`}
      accessibilityState={{ selected: selectMode ? selected : undefined }}
      style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
    >
      <Card style={[styles.base, selected && { borderColor: colors.primary, borderWidth: 2 }]}>
        <View style={styles.head}>
          <View style={[styles.fileIcon, { backgroundColor: colors.surfaceAlt }]}>
            {note.thumbnailUrl && !thumbFailed ? (
              <Image
                source={{ uri: note.thumbnailUrl }}
                style={styles.thumb}
                resizeMode="cover"
                resizeMethod="resize"
                accessibilityIgnoresInvertColors
                onError={() => setThumbFailed(true)}
              />
            ) : (
              <Ionicons name={KIND_ICON[note.kind]} size={20} color={kindColor} />
            )}
          </View>
          {compact ? <View style={styles.flex} /> : <View style={styles.flex}>{titleBlock}</View>}
          {trailing}
        </View>
        {compact ? titleBlock : null}
        <View style={styles.foot}>
          {note.badge ? <Badge label={note.badge.label} tone={note.badge.tone} /> : <View />}
          {selectMode ? null : (
            <View style={styles.actions}>
              <Pressable
                onPress={() => onStudy?.(note)}
                accessibilityRole="button"
                accessibilityLabel={`Study ${note.title}`}
                style={[styles.pill, { backgroundColor: colors.primarySoft, borderRadius: theme.radii.pill }]}
              >
                <Ionicons name="school-outline" size={14} color={colors.primary} />
                <Text variant="labelSm" color={colors.primary}>
                  Study
                </Text>
              </Pressable>
              <Pressable
                onPress={() => onToggleBookmark?.(note)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={bookmarked ? `Remove ${note.title} from saved` : `Save ${note.title}`}
                accessibilityState={{ selected: bookmarked }}
                style={[styles.bookmark, { backgroundColor: bookmarked ? colors.primarySoft : colors.surfaceAlt }]}
              >
                <Ionicons
                  name={bookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={16}
                  color={bookmarked ? colors.primary : colors.textBody}
                />
              </Pressable>
            </View>
          )}
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  base: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleBlock: { gap: 2 },
  fileIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumb: { width: 48, height: 48 },
  menu: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 'auto' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 36 },
  bookmark: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});

export default NoteCard;
