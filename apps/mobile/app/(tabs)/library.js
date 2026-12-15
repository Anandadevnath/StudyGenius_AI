import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';

import { Text } from '../../src/components/Text';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { ConfirmDialog } from '../../src/components/ConfirmDialog';
import { FadeInView } from '../../src/components/FadeInView';
import { NoteCard } from '../../src/features/library/NoteCard';
import { LibraryToolbar } from '../../src/features/library/LibraryToolbar';
import { LibraryEmptyState } from '../../src/features/library/LibraryEmptyState';
import { SelectionBar } from '../../src/features/library/SelectionBar';
import { OptionSheet } from '../../src/features/library/OptionSheet';
import { PhotoViewer } from '../../src/features/library/PhotoViewer';
import { UploadFab } from '../../src/features/library/UploadFab';
import { MAX_FILE_SIZE_BYTES } from '../../src/services/firebase/fileValidation';
import { UploadNameModal } from '../../src/features/library/UploadNameModal';
import { UploadProgressBanner } from '../../src/features/library/UploadProgressBanner';
import { RenameModal } from '../../src/features/library/RenameModal';
import { SortMenu } from '../../src/features/library/SortMenu';
import { toNoteCardShape } from '../../src/features/library/noteCardShape';
import { SORT_OPTIONS, useLibraryPrefs } from '../../src/features/library/useLibraryPrefs';
import { useLibraryActions } from '../../src/features/library/useLibraryActions';
import { filterAndSortNotes, getLibraryFilters } from '../../src/features/library/libraryUtils';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useNotesStore } from '../../src/stores/notesStore';
import { useAuthStore } from '../../src/stores/authStore';
import { useBookmarksStore } from '../../src/stores/bookmarksStore';
import { formatBytes, pluralize } from '../../src/utils/format';

const LOAD_MORE_DISTANCE = 480;

export default function LibraryScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const ownerUid = user?.uid;

  const storeNotes = useNotesStore((state) => state.notes);
  const load = useNotesStore((state) => state.load);
  const loadMore = useNotesStore((state) => state.loadMore);
  const hasMore = useNotesStore((state) => state.hasMore);
  const loadStatus = useNotesStore((state) => state.loadStatus);
  const loadError = useNotesStore((state) => state.loadError);
  const uploadStatus = useNotesStore((state) => state.status);
  const uploadProgress = useNotesStore((state) => state.uploadProgress);

  const bookmarkIds = useBookmarksStore((state) => state.ids);
  const loadBookmarks = useBookmarksStore((state) => state.load);
  const toggleBookmark = useBookmarksStore((state) => state.toggle);

  const { viewMode, sortBy, setViewMode, setSortBy } = useLibraryPrefs(ownerUid);
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMenuVisible, setSortMenuVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [fabHidden, setFabHidden] = useState(false);
  const scrollRef = useRef(null);
  const lastOffset = useRef(0);

  const showNewest = useCallback(() => {
    setActiveCategory('all');
    setSearchQuery('');
    setSortBy('recent');
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [setSortBy]);

  const actions = useLibraryActions({ ownerUid, storeNotes, onUploaded: showNewest });
  const { upload, study, menu, viewer, rename, remove, select } = actions;

  // "Upload Notes" on Home opens this screen with the upload sheet showing.
  const { upload: uploadParam } = useLocalSearchParams();
  useEffect(() => {
    if (uploadParam === '1') {
      upload.openSheet();
      router.setParams({ upload: undefined });
    }
  }, [uploadParam]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (ownerUid) load(ownerUid);
    loadBookmarks(ownerUid);
  }, [load, loadBookmarks, ownerUid]);

  // Back leaves multi-select first instead of the screen.
  useEffect(() => {
    if (!select.active) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      select.stop();
      return true;
    });
    return () => sub.remove();
  }, [select.active, select.stop]); // eslint-disable-line react-hooks/exhaustive-deps

  const filters = useMemo(() => getLibraryFilters(storeNotes, bookmarkIds), [storeNotes, bookmarkIds]);
  const visibleNotes = useMemo(
    () => filterAndSortNotes(storeNotes, searchQuery, activeCategory, sortBy, bookmarkIds).map(toNoteCardShape),
    [storeNotes, searchQuery, activeCategory, sortBy, bookmarkIds],
  );
  const totalSize = useMemo(() => storeNotes.reduce((sum, n) => sum + (n.size || 0), 0), [storeNotes]);

  // A chip can disappear (e.g. after deleting the last note of that type).
  useEffect(() => {
    if (!filters.some((filter) => filter.key === activeCategory)) setActiveCategory('all');
  }, [filters, activeCategory]);

  const isInitialLoading = loadStatus === 'loading' && storeNotes.length === 0;
  const hasNotes = storeNotes.length > 0;
  // One place shows a failed refresh: a banner over cached notes, or a full state without any.
  const fullError = Boolean(loadError) && !hasNotes;
  const bannerError = Boolean(loadError) && hasNotes;
  const showingList = !isInitialLoading && !fullError && visibleNotes.length > 0;
  const selectedSort = SORT_OPTIONS.find((o) => o.key === sortBy) || SORT_OPTIONS[0];
  const grid = viewMode === 'grid';

  const handleRefresh = useCallback(async () => {
    if (!ownerUid) return;
    setRefreshing(true);
    try {
      await load(ownerUid);
    } finally {
      setRefreshing(false);
    }
  }, [load, ownerUid]);

  const handleScroll = useCallback(
    (event) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      const y = contentOffset.y;
      const goingDown = y > lastOffset.current + 4 && y > 80;
      const goingUp = y < lastOffset.current - 4;
      lastOffset.current = y;
      if (goingDown) setFabHidden(true);
      else if (goingUp) setFabHidden(false);
      const nearEnd = y + layoutMeasurement.height > contentSize.height - LOAD_MORE_DISTANCE;
      if (nearEnd && hasMore && loadStatus !== 'loading' && ownerUid) loadMore(ownerUid);
    },
    [hasMore, loadStatus, loadMore, ownerUid],
  );

  const openNote = useCallback(
    (note) => {
      if (select.active) select.toggle(note);
      else if (note.isImage && note.downloadUrl) viewer.open(note);
      else study.open(note);
    },
    [select, viewer, study],
  );

  const startStudy = useCallback(
    (note) => {
      // A photo can only be quizzed; text notes also offer a summary.
      if (note.isText) study.open(note);
      else study.openQuiz(note);
    },
    [study],
  );

  const menuOptions = menu.note
    ? [
        menu.note.isImage && menu.note.downloadUrl
          ? { key: 'view', label: 'Open photo', icon: 'image-outline', onPress: () => viewer.open(menu.note) }
          : null,
        { key: 'study', label: 'Study', sub: 'Quiz or summary', icon: 'school-outline', onPress: () => startStudy(menu.note) },
        { key: 'rename', label: 'Rename', icon: 'pencil-outline', onPress: () => rename.start(menu.note) },
        { key: 'select', label: 'Select several', icon: 'checkbox-outline', onPress: () => select.start(menu.note) },
        { key: 'delete', label: 'Delete', icon: 'trash-outline', tone: 'danger', onPress: () => remove.ask(menu.note) },
      ].filter(Boolean)
    : [];

  const studyOptions = study.note
    ? [
        { key: 'quiz', label: 'Quiz me', sub: 'Practice questions from this note', icon: 'help-circle-outline', onPress: () => study.openQuiz(study.note) },
        study.note.isText
          ? { key: 'summary', label: 'Summarize', sub: 'Key points in seconds', icon: 'sparkles-outline', onPress: () => study.openSummary(study.note) }
          : null,
      ].filter(Boolean)
    : [];

  const uploadOptions = [
    { key: 'camera', label: 'Take a photo', sub: 'Capture a page with your camera', icon: 'camera-outline', onPress: upload.takePhoto },
    {
      key: 'gallery',
      label: 'Choose from gallery',
      sub: 'Select an image already on your device',
      icon: 'images-outline',
      bg: colors.aiHighlightSoft,
      fg: colors.aiHighlight,
      onPress: upload.pickFromGallery,
    },
  ];

  const renderEmpty = () => {
    if (isInitialLoading) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text variant="body" color={colors.textMuted}>
            Loading your library...
          </Text>
        </View>
      );
    }
    if (fullError) {
      return (
        <LibraryEmptyState variant="error" message={loadError} actionLabel="Try again" actionIcon="refresh" onAction={() => load(ownerUid)} />
      );
    }
    if (!hasNotes) {
      return <LibraryEmptyState variant="empty" actionLabel="Upload your first note" actionIcon="add-circle" onAction={upload.openSheet} />;
    }
    return (
      <LibraryEmptyState
        variant="nomatch"
        actionLabel="Clear filters"
        actionIcon="close-circle-outline"
        onAction={() => {
          setSearchQuery('');
          setActiveCategory('all');
        }}
      />
    );
  };

  return (
    <Screen edges={['top']}>
      <View style={styles.headerWrap}>
        <ScreenHeader title="Notes Library" />
        {select.active ? (
          <SelectionBar
            count={select.ids.length}
            total={visibleNotes.length}
            onSelectAll={() =>
              select.setAll(select.ids.length === visibleNotes.length ? [] : visibleNotes.map((n) => n.id))
            }
            onDelete={select.askBulkDelete}
            onCancel={select.stop}
          />
        ) : (
          <LibraryToolbar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            filters={filters}
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            sortLabel={selectedSort.label}
            onSortPress={() => setSortMenuVisible(true)}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
          />
        )}
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, !showingList && styles.grow]}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={32}
        onScroll={handleScroll}
        onScrollBeginDrag={Keyboard.dismiss}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} colors={[colors.primary]} />
        }
      >
        {bannerError ? (
          <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft }]}>
            <Text variant="labelSm" color={colors.danger} style={styles.flex}>
              {loadError}
            </Text>
            <Text variant="labelSm" color={colors.primary} onPress={() => load(ownerUid)} accessibilityRole="button" style={styles.retry}>
              Retry
            </Text>
          </View>
        ) : null}

        {showingList ? (
          <>
            <Text variant="labelSm" color={colors.textMuted}>
              {pluralize(visibleNotes.length, 'note')}
              {visibleNotes.length === storeNotes.length && totalSize > 0 ? ` · ${formatBytes(totalSize)}` : ''}
            </Text>
            <View style={grid ? styles.grid : styles.list}>
              {visibleNotes.map((note, index) => (
                <FadeInView key={note.id} delay={Math.min(index, 6) * 40} style={grid ? styles.gridItem : undefined}>
                  <NoteCard
                    note={note}
                    compact={grid}
                    bookmarked={bookmarkIds.includes(note.id)}
                    selectMode={select.active}
                    selected={select.ids.includes(note.id)}
                    onOpen={openNote}
                    onLongPress={select.active ? select.toggle : select.start}
                    onStudy={startStudy}
                    onMenu={menu.open}
                    onToggleBookmark={(n) => toggleBookmark(n.id)}
                  />
                </FadeInView>
              ))}
              {/* Keeps a lone last card at column width instead of stretching. */}
              {grid && visibleNotes.length % 2 === 1 ? <View style={styles.gridItem} /> : null}
            </View>
            {hasMore && loadStatus === 'loading' ? <ActivityIndicator color={colors.primary} style={styles.more} /> : null}
          </>
        ) : (
          renderEmpty()
        )}
      </ScrollView>

      {/* Uploads run one at a time, so the progress card takes the button's place. */}
      {uploadStatus === 'uploading' ? (
        <UploadProgressBanner progress={uploadProgress} />
      ) : select.active ? null : (
        <UploadFab hidden={fabHidden || !hasNotes} onPress={upload.openSheet} />
      )}

      <OptionSheet
        visible={upload.sheetVisible}
        title="Add study material"
        subtitle={`JPG, PNG or WEBP, up to ${formatBytes(MAX_FILE_SIZE_BYTES)}.`}
        options={uploadOptions}
        onClose={upload.closeSheet}
      />
      <UploadNameModal
        visible={upload.nameVisible}
        file={upload.file}
        title={upload.title}
        onTitleChange={upload.setTitle}
        saving={upload.saving}
        progress={uploadProgress}
        onSave={upload.save}
        onClose={upload.closeName}
      />
      <SortMenu
        visible={sortMenuVisible}
        options={SORT_OPTIONS}
        value={sortBy}
        onSelect={(key) => {
          setSortBy(key);
          setSortMenuVisible(false);
        }}
        onClose={() => setSortMenuVisible(false)}
      />
      <OptionSheet
        visible={Boolean(menu.note)}
        title={menu.note?.title ?? ''}
        subtitle={menu.note?.meta}
        options={menuOptions}
        onClose={menu.close}
      />
      <OptionSheet
        visible={Boolean(study.note)}
        title="Study this note"
        subtitle={study.note?.title}
        options={studyOptions}
        onClose={study.close}
      />
      <PhotoViewer
        visible={Boolean(viewer.note)}
        uri={viewer.note?.downloadUrl}
        title={viewer.note?.title ?? ''}
        onClose={viewer.close}
        onQuiz={
          viewer.note
            ? () => {
                const note = viewer.note;
                viewer.close();
                study.openQuiz(note);
              }
            : undefined
        }
      />
      <RenameModal visible={rename.visible} title={rename.title} onTitleChange={rename.setTitle} onSave={rename.save} onClose={rename.close} />
      <ConfirmDialog
        visible={Boolean(remove.target)}
        icon="trash-outline"
        tone="danger"
        title="Delete this note?"
        message={`"${remove.target?.title ?? ''}" will be removed from your library.`}
        confirmLabel="Delete"
        cancelLabel="Keep"
        onConfirm={remove.confirm}
        onCancel={remove.cancel}
      />
      <ConfirmDialog
        visible={select.bulkDeleteVisible}
        icon="trash-outline"
        tone="danger"
        title={`Delete ${pluralize(select.ids.length, 'note')}?`}
        message="They will be removed from your library. This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        onConfirm={select.confirmBulkDelete}
        onCancel={select.cancelBulkDelete}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerWrap: { paddingHorizontal: 16, gap: 12 },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 104, gap: 12 },
  grow: { flexGrow: 1 },
  list: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  gridItem: { width: '48%' },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12 },
  retry: { minHeight: 44, paddingHorizontal: 8, textAlignVertical: 'center' },
  more: { paddingVertical: 12 },
});
