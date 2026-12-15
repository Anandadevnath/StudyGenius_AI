import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Chip } from '../../components/Chip';
import { useTheme } from '../../theme/ThemeProvider';

/** Search box, category chips, sort button and list/grid switch. */
export function LibraryToolbar({
  searchQuery,
  onSearchChange,
  filters,
  activeCategory,
  onCategoryChange,
  sortLabel,
  onSortPress,
  viewMode,
  onViewModeChange,
}) {
  const theme = useTheme();
  const { colors } = theme;

  return (
    <>
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="search" size={18} color={colors.iconMuted} />
        <TextInput
          placeholder="Search your notes and uploaded files"
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={onSearchChange}
          returnKeyType="search"
          style={[styles.searchInput, { color: colors.textHeading, fontFamily: theme.fontFamilies.body }]}
        />
        {searchQuery ? (
          <Pressable onPress={() => onSearchChange('')} accessibilityRole="button" accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {filters.map((filter) => (
          <Chip
            key={filter.key}
            label={filter.label}
            count={filter.count}
            active={activeCategory === filter.key}
            onPress={() => onCategoryChange(filter.key)}
          />
        ))}
      </ScrollView>
      <View style={styles.sortRow}>
        <Pressable
          style={[styles.sortButton, { borderColor: colors.border, backgroundColor: colors.surface }]}
          onPress={onSortPress}
          accessibilityRole="button"
          accessibilityLabel={`Sort notes, currently ${sortLabel}`}
        >
          <Ionicons name="swap-vertical-outline" size={16} color={colors.textBody} />
          <Text variant="labelSm" color={colors.textBody}>
            {sortLabel}
          </Text>
          <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
        </Pressable>
        <View style={styles.viewToggle}>
          {['list', 'grid'].map((mode) => (
            <Pressable
              key={mode}
              onPress={() => onViewModeChange(mode)}
              accessibilityRole="button"
              accessibilityLabel={`${mode} view`}
              accessibilityState={{ selected: viewMode === mode }}
              style={styles.viewButton}
            >
              <Ionicons
                name={mode === 'list' ? 'list' : 'grid-outline'}
                size={18}
                color={viewMode === mode ? colors.primary : colors.textMuted}
              />
            </Pressable>
          ))}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 14 },
  filters: { gap: 8, paddingRight: 8 },
  sortRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sortButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10 },
  viewToggle: { flexDirection: 'row', gap: 4 },
  viewButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});

export default LibraryToolbar;
