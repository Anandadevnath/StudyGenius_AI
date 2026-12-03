import { useState, useCallback, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  View,
  Pressable,
  TextInput,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';

import { Text } from '../../src/components/Text';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { Chip } from '../../src/components/Chip';
import { NoteCard } from '../../src/features/library/NoteCard';
import {
  filterAndSortNotes,
  getLibraryFilters,
  getNoteFileType,
} from '../../src/features/library/libraryUtils';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useToast } from '../../src/components/Toast';
import { useNotesStore } from '../../src/stores/notesStore';
import { useAuthStore } from '../../src/stores/authStore';
import { MAX_FILE_SIZE_BYTES } from '../../src/services/firebase/fileValidation';

const SUPPORTED_DOC_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
];
const SUPPORTED_DOC_EXTS = ['pdf', 'docx', 'txt', 'jpg', 'jpeg', 'png', 'webp'];
const MIME_BY_EXTENSION = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};
const MAX_FILE_SIZE = MAX_FILE_SIZE_BYTES; // keep UI validation in sync with uploads
const SORT_OPTIONS = [
  { key: 'recent', label: 'Recently added' },
  { key: 'title', label: 'Name' },
  { key: 'size', label: 'File size' },
];

function extensionOf(name) {
  const match = /\.([a-z0-9]+)$/i.exec(name ?? '');
  return match ? match[1].toLowerCase() : '';
}

/** Pickers sometimes omit the MIME type; derive it from the file extension. */
function resolveMimeType(file) {
  const mime = file.mimeType || file.type || '';
  if (SUPPORTED_DOC_TYPES.includes(mime)) return mime;
  return MIME_BY_EXTENSION[extensionOf(file.name)] || mime;
}

function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes ?? 0} B`;
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * Maps a stored note (from notesStore/Firestore) into the shape NoteCard expects
 * (title / course / meta / badge / actions).
 */
function toNoteCardShape(note) {
  const fileType = getNoteFileType(note);
  const statusLabel = note.pendingSync
    ? 'Syncing'
    : note.status === 'processing'
      ? 'Processing'
      : note.status === 'error'
        ? 'Needs attention'
        : 'Uploaded';
  return {
    id: note.noteId ?? note.id,
    title: note.title || 'Untitled',
    course: note.subject || note.course || 'Study material',
    meta: `${fileType}${note.size ? ` • ${formatBytes(note.size)}` : ''}`,
    fileType: note.fileType,
    badge: {
      label: statusLabel,
      tone: note.pendingSync
        ? 'ai'
        : note.status === 'error'
          ? 'danger'
          : note.status === 'processing'
            ? 'ai'
            : 'success',
    },
    actions: [{ label: 'Study', icon: 'book' }],
  };
}

export default function LibraryScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { colors } = theme;
  const { showToast } = useToast();
  const {
    addNote,
    removeNote,
    renameNote,
    loadMore,
    status: uploadStatus,
    loadStatus,
    loadError,
    uploadProgress,
    error: uploadError,
    notes: storeNotes,
    load,
    hasMore,
    clearError,
    clearLoadError,
  } = useNotesStore();
  const { user } = useAuthStore();
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [viewMode, setViewMode] = useState('list');
  const [sortMenuVisible, setSortMenuVisible] = useState(false);
  const [actionSheetVisible, setActionSheetVisible] = useState(false);
  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [renameNoteId, setRenameNoteId] = useState(null);
  const [renameTitle, setRenameTitle] = useState('');
  const lastLoadErrorRef = useRef(null);

  const ownerUid = user?.uid;

  // Load notes from cache + Firestore on mount.
  useEffect(() => {
    if (ownerUid) load(ownerUid);
  }, [load, ownerUid]);

  // Upload errors are also shown as a toast; clear the stored error so a stale
  // banner never sits on screen after the toast has gone.
  useEffect(() => {
    if (!uploadError) return undefined;
    const timer = setTimeout(clearError, 5000);
    return () => clearTimeout(timer);
  }, [uploadError, clearError]);

  // Show a refresh failure once, then dismiss it automatically.
  useEffect(() => {
    if (!loadError) {
      lastLoadErrorRef.current = null;
      return undefined;
    }
    if (lastLoadErrorRef.current !== loadError) {
      lastLoadErrorRef.current = loadError;
      showToast({ tone: 'error', title: 'Library not refreshed', message: loadError });
    }
    const timer = setTimeout(clearLoadError, 6000);
    return () => clearTimeout(timer);
  }, [loadError, clearLoadError, showToast]);

  // Render real stored notes, falling back to a welcome empty state.
  const filters = getLibraryFilters(storeNotes);
  const visibleNotes = filterAndSortNotes(storeNotes, searchQuery, activeCategory, sortBy).map(
    toNoteCardShape,
  );
  const isInitialLoading = loadStatus === 'loading' && storeNotes.length === 0;
  const loadErrorVisible = Boolean(loadError);
  const selectedSort = SORT_OPTIONS.find((option) => option.key === sortBy) || SORT_OPTIONS[0];

  const handleUpload = useCallback(
    async (rawFile) => {
      if (!ownerUid) {
        showToast({
          tone: 'error',
          title: 'Not signed in',
          message: 'Sign in to upload study material.',
        });
        return;
      }

      const mime = resolveMimeType(rawFile);
      const extension = extensionOf(rawFile.name);
      if (!SUPPORTED_DOC_TYPES.includes(mime) && !SUPPORTED_DOC_EXTS.includes(extension)) {
        showToast({
          tone: 'error',
          title: 'Unsupported format',
          message: 'Supported: PDF, DOCX, TXT, JPG, PNG, WEBP.',
        });
        return;
      }

      // Some pickers omit the size; read it from the local file when needed.
      let size = rawFile.size;
      if ((typeof size !== 'number' || size <= 0) && rawFile.uri) {
        try {
          const info = await FileSystem.getInfoAsync(rawFile.uri);
          if (info?.size) size = info.size;
        } catch (_error) {
          // Fall through to the empty-file message below.
        }
      }
      if (typeof size !== 'number' || size <= 0) {
        showToast({
          tone: 'error',
          title: 'Empty file',
          message: 'That file has no readable content.',
        });
        return;
      }
      if (size > MAX_FILE_SIZE) {
        showToast({
          tone: 'error',
          title: 'File too large',
          message: `Maximum file size is ${formatBytes(MAX_FILE_SIZE)}.`,
        });
        return;
      }

      // Generate a simple title from filename
      const title = rawFile.name?.replace(/\.[^/.]+$/, '') || 'Untitled';

      try {
        const result = await addNote({
          ownerUid,
          file: { uri: rawFile.uri, name: rawFile.name, mimeType: mime, size },
          title,
        });

        // Make sure the new note is actually visible even if a filter or search
        // was active when the upload started.
        setActiveCategory('all');
        setSearchQuery('');
        setSortBy('recent');

        if (result?.pendingSync) {
          showToast({
            tone: 'info',
            title: 'Saved on this device',
            message: `${title} will sync to the cloud when the connection returns.`,
          });
        } else {
          showToast({
            tone: 'success',
            title: 'Upload complete',
            message: `${title} added to your library.`,
          });
        }
      } catch (err) {
        showToast({
          tone: 'error',
          title: 'Upload failed',
          message: err?.message || 'Could not upload file.',
        });
      }
    },
    [ownerUid, showToast, addNote],
  );

  const handleStudyNote = useCallback(
    async (cardNote) => {
      const raw = storeNotes.find((n) => (n.id ?? n.noteId) === cardNote.id);
      const title = raw?.title || cardNote.title || '';
      const isText = raw?.fileType === 'text/plain' || title.toLowerCase().endsWith('.txt');
      let content = '';
      if (isText && raw?.downloadUrl) {
        try {
          const res = await fetch(raw.downloadUrl);
          if (res.ok) {
            content = await res.text();
          }
        } catch (_err) {
          // Fall back to opening summary screen with title pre-filled
        }
      }
      if (isText && !content) {
        showToast({
          tone: 'info',
          title: 'Note opened',
          message: 'Could not load note text. Paste the content below to summarize.',
        });
      } else if (!isText) {
        showToast({
          tone: 'info',
          title: 'Note opened',
          message: `${title} added to the summary screen. Paste relevant text below to summarize.`,
        });
      }
      router.push({ pathname: '/summary', params: { title, content } });
    },
    [storeNotes, router, showToast],
  );

  const handleDelete = useCallback(
    async (noteId) => {
      try {
        await removeNote(noteId, ownerUid);
        showToast({
          tone: 'success',
          title: 'Deleted',
          message: 'Note removed from your library.',
        });
      } catch (err) {
        showToast({
          tone: 'error',
          title: 'Delete failed',
          message: err?.message || 'Could not delete note.',
        });
      }
    },
    [removeNote, ownerUid, showToast],
  );

  const handleOpenRename = useCallback((note) => {
    setRenameNoteId(note.noteId ?? note.id ?? null);
    setRenameTitle(note.title || '');
    setRenameModalVisible(true);
  }, []);

  const handleSaveRename = useCallback(() => {
    if (!renameNoteId) return;
    const title = renameTitle.trim();
    if (!title) {
      showToast({ tone: 'error', title: 'Invalid name', message: 'Note name cannot be empty.' });
      return;
    }
    try {
      const saveRequest = renameNote({ noteId: renameNoteId, ownerUid, title });
      setRenameModalVisible(false);
      setRenameNoteId(null);
      setRenameTitle('');
      showToast({ tone: 'success', title: 'Renamed', message: `Renamed to "${title}".` });
      saveRequest.catch((err) => {
        showToast({
          tone: 'error',
          title: 'Rename failed',
          message: err?.message || 'Could not save the new name.',
        });
      });
    } catch (err) {
      showToast({
        tone: 'error',
        title: 'Rename failed',
        message: err?.message || 'Could not rename note.',
      });
    }
  }, [renameNoteId, renameTitle, ownerUid, renameNote, showToast]);

  const pickDocument = useCallback(async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: SUPPORTED_DOC_TYPES,
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        await handleUpload({
          uri: asset.uri,
          name: asset.name,
          mimeType: asset.mimeType,
          size: asset.size,
        });
      }
    } catch (err) {
      if (err?.code !== 'E_DOCUMENT_PICKER_CANCELLED') {
        showToast({
          tone: 'error',
          title: 'Picker error',
          message: err?.message || 'Could not pick document.',
        });
      }
    }
  }, [handleUpload, showToast]);

  const pickImage = useCallback(
    async (sourceType) => {
      const { status: permStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permStatus !== 'granted') {
        showToast({
          tone: 'error',
          title: 'Permission required',
          message: 'Allow access to photos to upload images.',
        });
        return;
      }
      try {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.8,
          base64: false,
        });
        if (!result.canceled && result.assets?.[0]) {
          const asset = result.assets[0];
          await handleUpload({
            uri: asset.uri,
            name: asset.fileName || `photo-${Date.now()}.jpg`,
            mimeType: asset.mimeType || 'image/jpeg',
            size: asset.fileSize,
          });
        }
      } catch (err) {
        showToast({
          tone: 'error',
          title: 'Picker error',
          message: err?.message || 'Could not pick image.',
        });
      }
    },
    [handleUpload, showToast],
  );

  const takePhoto = useCallback(async () => {
    const { status: camStatus } = await ImagePicker.requestCameraPermissionsAsync();
    if (camStatus !== 'granted') {
      showToast({
        tone: 'error',
        title: 'Permission required',
        message: 'Allow camera access to take photos.',
      });
      return;
    }
    try {
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: false,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        await handleUpload({
          uri: asset.uri,
          name: asset.fileName || `photo-${Date.now()}.jpg`,
          mimeType: asset.mimeType || 'image/jpeg',
          size: asset.fileSize,
        });
      }
    } catch (err) {
      showToast({
        tone: 'error',
        title: 'Camera error',
        message: err?.message || 'Could not take photo.',
      });
    }
  }, [handleUpload, showToast]);

  const openActionSheet = useCallback(() => {
    setActionSheetVisible(true);
  }, []);

  const closeActionSheet = useCallback(() => {
    setActionSheetVisible(false);
  }, []);

  const renderActionSheet = () => {
    if (!actionSheetVisible) return null;
    const sheetBg = theme.scheme === 'dark' ? theme.colors.surface : theme.colors.surfaceAlt;
    const sheetText = theme.scheme === 'dark' ? theme.colors.textHeading : theme.colors.textHeading;
    return (
      <View
        style={[
          styles.actionSheetOverlay,
          { backgroundColor: theme.scheme === 'dark' ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.3)' },
        ]}
        onTouchStart={closeActionSheet}
      >
        <View
          style={[styles.actionSheet, { backgroundColor: sheetBg }]}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <Text variant="title" color={sheetText} style={styles.actionSheetTitle}>
            Add Study Material
          </Text>
          <Pressable
            style={styles.actionItem}
            onPress={() => {
              closeActionSheet();
              takePhoto();
            }}
          >
            <Ionicons
              name="camera-outline"
              size={22}
              color={theme.colors.primary}
              style={styles.actionIcon}
            />
            <Text variant="body" color={theme.colors.textHeading}>
              Take a Photo
            </Text>
          </Pressable>
          <Pressable
            style={styles.actionItem}
            onPress={() => {
              closeActionSheet();
              pickImage('library');
            }}
          >
            <Ionicons
              name="image-outline"
              size={22}
              color={theme.colors.primary}
              style={styles.actionIcon}
            />
            <Text variant="body" color={theme.colors.textHeading}>
              Choose from Gallery
            </Text>
          </Pressable>
          <Pressable
            style={styles.actionItem}
            onPress={() => {
              closeActionSheet();
              pickDocument();
            }}
          >
            <Ionicons
              name="document-outline"
              size={22}
              color={theme.colors.primary}
              style={styles.actionIcon}
            />
            <Text variant="body" color={theme.colors.textHeading}>
              Choose Document (PDF, DOCX, TXT)
            </Text>
          </Pressable>
          <Pressable style={[styles.actionItem, styles.actionCancel]} onPress={closeActionSheet}>
            <Text variant="body" color={theme.colors.danger}>
              Cancel
            </Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <Screen edges={['top']}>
      <View style={styles.headerWrap}>
        <ScreenHeader title="Notes Library" />
        <View
          style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Ionicons name="search" size={18} color={colors.iconMuted} />
          <TextInput
            placeholder="Search your notes and uploaded files"
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            style={[
              styles.searchInput,
              { color: colors.textHeading, fontFamily: theme.fontFamilies.body },
            ]}
          />
          {searchQuery ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {filters.map((s) => (
            <Chip
              key={s.key}
              label={s.label}
              count={s.count}
              active={activeCategory === s.key}
              onPress={() => setActiveCategory(s.key)}
            />
          ))}
        </ScrollView>
        <View style={styles.sortRow}>
          <Pressable
            style={[
              styles.sortButton,
              { borderColor: colors.border, backgroundColor: colors.surface },
            ]}
            onPress={() => setSortMenuVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={`Sort notes, currently ${selectedSort.label}`}
          >
            <Ionicons name="swap-vertical-outline" size={16} color={colors.textBody} />
            <Text variant="labelSm" color={colors.textBody}>
              {selectedSort.label}
            </Text>
            <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
          </Pressable>
          <View style={styles.viewToggle}>
            {['list', 'grid'].map((mode) => (
              <Pressable
                key={mode}
                onPress={() => setViewMode(mode)}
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
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {loadErrorVisible && storeNotes.length > 0 ? (
          <View style={[styles.errorMessage, { backgroundColor: colors.dangerSoft }]}>
            <Text variant="labelSm" color={colors.danger}>
              {loadError}
            </Text>
            <Pressable onPress={() => load(ownerUid)} accessibilityRole="button">
              <Text variant="labelSm" color={colors.primary}>
                Retry
              </Text>
            </Pressable>
          </View>
        ) : null}
        {isInitialLoading ? (
          <View style={styles.emptyWrap}>
            <ActivityIndicator color={colors.primary} />
            <Text variant="body" color={colors.textMuted}>
              Loading your library...
            </Text>
          </View>
        ) : loadErrorVisible ? (
          <View style={styles.emptyWrap}>
            <Ionicons name="cloud-offline-outline" size={36} color={colors.danger} />
            <Text variant="title" color={colors.textHeading} style={styles.emptyTitle}>
              Could not load your library
            </Text>
            <Text variant="body" color={colors.textMuted} style={styles.emptySub}>
              {loadError}
            </Text>
            <Pressable onPress={() => load(ownerUid)} accessibilityRole="button">
              <Text variant="labelSm" color={colors.primary}>
                Retry
              </Text>
            </Pressable>
          </View>
        ) : visibleNotes.length > 0 ? (
          <>
            <Text variant="labelSm" color={colors.textMuted}>
              {visibleNotes.length} {visibleNotes.length === 1 ? 'material' : 'materials'}
            </Text>
            <View style={viewMode === 'grid' ? styles.grid : styles.list}>
              {visibleNotes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  compact={viewMode === 'grid'}
                  onDelete={() => handleDelete(note.id)}
                  onRename={handleOpenRename}
                  onAction={handleStudyNote}
                />
              ))}
            </View>
            {hasMore ? (
              <Pressable
                style={[styles.loadMore, { borderColor: colors.border }]}
                onPress={() => loadMore(ownerUid)}
                disabled={loadStatus === 'loading'}
                accessibilityRole="button"
              >
                {loadStatus === 'loading' ? <ActivityIndicator color={colors.primary} /> : null}
                <Text variant="labelSm" color={colors.primary}>
                  {loadStatus === 'loading' ? 'Loading...' : 'Load more'}
                </Text>
              </Pressable>
            ) : null}
          </>
        ) : storeNotes.length === 0 ? (
          <View style={styles.emptyWrap}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceAlt }]}>
              <Ionicons name="document-text-outline" size={40} color={colors.textMuted} />
            </View>
            <Text variant="title" color={colors.textHeading} style={styles.emptyTitle}>
              No notes yet
            </Text>
            <Text variant="body" color={colors.textMuted} style={styles.emptySub}>
              Add your first study material to start building your library.
            </Text>
          </View>
        ) : (
          <View style={styles.emptyWrap}>
            <Text variant="title" color={colors.textHeading} style={styles.emptyTitle}>
              No matching materials
            </Text>
            <Text variant="body" color={colors.textMuted} style={styles.emptySub}>
              Try another search or category.
            </Text>
            <Pressable
              onPress={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              accessibilityRole="button"
            >
              <Text variant="labelSm" color={colors.primary}>
                Clear filters
              </Text>
            </Pressable>
          </View>
        )}
        <View
          style={[
            styles.supported,
            { backgroundColor: colors.primarySoft, borderRadius: theme.radii.card },
          ]}
        >
          <Text variant="labelSm" color={colors.textBody}>
            Supported formats
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            {SUPPORTED_DOC_EXTS.map((extension) => extension.toUpperCase()).join(' • ')} · Up to{' '}
            {formatBytes(MAX_FILE_SIZE)}
          </Text>
        </View>
      </ScrollView>

      <View style={styles.fabWrap} pointerEvents="box-none">
        <Pressable
          style={[styles.fab, { backgroundColor: colors.primary }]}
          onPress={openActionSheet}
        >
          <Ionicons name="add-circle" size={22} color="#fff" />
          <Text variant="title" color="#fff">
            Upload Note
          </Text>
        </Pressable>
      </View>

      {renderActionSheet()}

      <Modal
        visible={sortMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSortMenuVisible(false)}
      >
        <Pressable style={styles.renameBackdrop} onPress={() => setSortMenuVisible(false)}>
          <View style={[styles.sortMenu, { backgroundColor: colors.surface }]}>
            <Text variant="title" color={colors.textHeading} style={styles.renameTitle}>
              Sort materials
            </Text>
            {SORT_OPTIONS.map((option) => (
              <Pressable
                key={option.key}
                style={styles.sortOption}
                onPress={() => {
                  setSortBy(option.key);
                  setSortMenuVisible(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: sortBy === option.key }}
              >
                <Text
                  variant="body"
                  color={sortBy === option.key ? colors.primary : colors.textBody}
                >
                  {option.label}
                </Text>
                {sortBy === option.key ? (
                  <Ionicons name="checkmark" size={18} color={colors.primary} />
                ) : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={renameModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameModalVisible(false)}
      >
        <Pressable style={styles.renameBackdrop} onPress={() => setRenameModalVisible(false)}>
          <Pressable
            style={[styles.renameCard, { backgroundColor: colors.surface }]}
            onPress={() => {}}
          >
            <Text variant="title" color={colors.textHeading} style={styles.renameTitle}>
              Rename note
            </Text>
            <Input
              style={styles.renameInput}
              value={renameTitle}
              onChangeText={setRenameTitle}
              placeholder="Enter a new name"
              autoCapitalize="sentences"
            />
            <View style={styles.renameActions}>
              <Button
                label="Cancel"
                variant="outline"
                fullWidth={false}
                style={styles.renameAction}
                onPress={() => setRenameModalVisible(false)}
              />
              <Button
                label="Save"
                fullWidth={false}
                style={styles.renameAction}
                onPress={handleSaveRename}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Upload progress banner */}
      {uploadStatus === 'uploading' && (
        <View
          style={[styles.progressBanner, { backgroundColor: colors.primarySoft }]}
          pointerEvents="none"
        >
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                { backgroundColor: colors.primary, width: `${uploadProgress}%` },
              ]}
            />
          </View>
          <Text variant="labelSm" color={colors.primary}>
            Uploading... {uploadProgress}%
          </Text>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerWrap: { paddingHorizontal: 16, gap: 12 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14 },
  filters: { gap: 8, paddingRight: 8 },
  sortRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sortButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
  },
  viewToggle: { flexDirection: 'row', gap: 4 },
  viewButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 140, gap: 12 },
  list: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  errorMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderRadius: 10,
  },
  emptyWrap: { alignItems: 'center', gap: 12, paddingVertical: 60 },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { marginTop: 8 },
  emptySub: { textAlign: 'center', paddingHorizontal: 40 },
  supported: { alignItems: 'center', gap: 4, padding: 16 },
  loadMore: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  sortMenu: { width: '100%', maxWidth: 360, alignSelf: 'center', borderRadius: 14, padding: 16 },
  sortOption: {
    minHeight: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fabWrap: { position: 'absolute', bottom: 76, left: 0, right: 0, alignItems: 'center' },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
    height: 54,
    borderRadius: 27,
  },
  actionSheetOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    zIndex: 100,
  },
  actionSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 30,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 10,
  },
  actionSheetTitle: { textAlign: 'center', marginBottom: 8 },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  actionIcon: { width: 28 },
  actionCancel: {
    borderTopWidth: 1,
    borderTopColor: '#E5E9F2',
    marginTop: 4,
    justifyContent: 'center',
  },
  renameBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  renameCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    gap: 14,
  },
  renameInput: { width: '100%' },
  renameTitle: { textAlign: 'center', marginBottom: 4 },
  renameActions: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 4 },
  renameAction: { flex: 1 },
  progressBanner: {
    position: 'absolute',
    bottom: 80,
    left: 16,
    right: 16,
    padding: 12,
    borderRadius: 12,
    gap: 6,
  },
  progressBar: { height: 4, borderRadius: 2, backgroundColor: '#E5E9F2', overflow: 'hidden' },
  progressFill: { height: '100%' },
});
