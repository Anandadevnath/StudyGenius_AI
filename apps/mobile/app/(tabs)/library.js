import { useState, useCallback, useEffect } from 'react';
import { ScrollView, StyleSheet, View, Pressable, TextInput, Modal } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';

import { Text } from '../../src/components/Text';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { Chip } from '../../src/components/Chip';
import { Badge } from '../../src/components/Badge';
import { IngestionBanner } from '../../src/features/library/IngestionBanner';
import { NoteCard } from '../../src/features/library/NoteCard';
import { WeeklyRecap } from '../../src/features/library/WeeklyRecap';
import { subjects } from '../../src/data/mockData';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useToast } from '../../src/components/Toast';
import { useNotesStore } from '../../src/stores/notesStore';
import { useAuthStore } from '../../src/stores/authStore';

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
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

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
  return {
    id: note.noteId ?? note.id,
    title: note.title || 'Untitled',
    course: 'Uploaded',
    meta: `${note.fileType ? note.fileType.split('/')[1].toUpperCase() : 'File'} • ${formatBytes(note.size)}`,
    fileType: note.fileType,
    badge: { label: 'AI Summary Ready', tone: 'highlight' },
    actions: [{ label: 'Study', icon: 'book' }],
  };
}

export default function LibraryScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { colors } = theme;
  const { showToast } = useToast();
  const { addNote, removeNote, renameNote, status: uploadStatus, uploadProgress, error: uploadError, notes: storeNotes, load } = useNotesStore();
  const { user } = useAuthStore();
  const [activeSubject, setActiveSubject] = useState('all');
  const [actionSheetVisible, setActionSheetVisible] = useState(false);
  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [renameNoteId, setRenameNoteId] = useState(null);
  const [renameTitle, setRenameTitle] = useState('');

  const ownerUid = user?.uid ?? 'demo-user';

  // Load notes from cache + Firestore on mount.
  useEffect(() => {
    load(ownerUid);
  }, [load, ownerUid]);

  // Render real stored notes, falling back to a welcome empty state.
  const notes = storeNotes.map(toNoteCardShape);

  const handleUpload = useCallback(async (file) => {
    if (file.size > MAX_FILE_SIZE) {
      showToast({ tone: 'error', title: 'File too large', message: 'Maximum file size is 50 MB.' });
      return;
    }
    const mime = file.mimeType || file.type || '';
    if (!SUPPORTED_DOC_TYPES.includes(mime) && !SUPPORTED_DOC_EXTS.some((ext) => file.name?.toLowerCase().endsWith(ext))) {
      showToast({ tone: 'error', title: 'Unsupported format', message: 'Supported: PDF, DOCX, TXT.' });
      return;
    }

    // Generate a simple title from filename
    const title = file.name?.replace(/\.[^/.]+$/, '') || 'Untitled';

    try {
      await addNote({ ownerUid, file: { uri: file.uri, name: file.name, mimeType: mime, size: file.size }, title });
      showToast({ tone: 'success', title: 'Upload complete', message: `${title} added to your library.` });
    } catch (err) {
      showToast({ tone: 'error', title: 'Upload failed', message: err?.message || 'Could not upload file.' });
    }
  }, [ownerUid, showToast, addNote]);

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

  const handleDelete = useCallback(async (noteId) => {
    try {
      await removeNote(noteId, ownerUid);
      showToast({ tone: 'success', title: 'Deleted', message: 'Note removed from your library.' });
    } catch (err) {
      showToast({ tone: 'error', title: 'Delete failed', message: err?.message || 'Could not delete note.' });
    }
  }, [removeNote, ownerUid, showToast]);

  const handleOpenRename = useCallback((note) => {
    setRenameNoteId((note.noteId ?? note.id) ?? null);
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
        showToast({ tone: 'error', title: 'Rename failed', message: err?.message || 'Could not save the new name.' });
      });
    } catch (err) {
      showToast({ tone: 'error', title: 'Rename failed', message: err?.message || 'Could not rename note.' });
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
        await handleUpload({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType, size: asset.size });
      }
    } catch (err) {
      if (err?.code !== 'E_DOCUMENT_PICKER_CANCELLED') {
        showToast({ tone: 'error', title: 'Picker error', message: err?.message || 'Could not pick document.' });
      }
    }
  }, [handleUpload, showToast]);

  const pickImage = useCallback(async (sourceType) => {
    const { status: permStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permStatus !== 'granted') {
      showToast({ tone: 'error', title: 'Permission required', message: 'Allow access to photos to upload images.' });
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
        await handleUpload({ uri: asset.uri, name: asset.fileName || `photo-${Date.now()}.jpg`, mimeType: asset.mimeType || 'image/jpeg', size: asset.fileSize });
      }
    } catch (err) {
      showToast({ tone: 'error', title: 'Picker error', message: err?.message || 'Could not pick image.' });
    }
  }, [handleUpload, showToast]);

  const takePhoto = useCallback(async () => {
    const { status: camStatus } = await ImagePicker.requestCameraPermissionsAsync();
    if (camStatus !== 'granted') {
      showToast({ tone: 'error', title: 'Permission required', message: 'Allow camera access to take photos.' });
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
        await handleUpload({ uri: asset.uri, name: asset.fileName || `photo-${Date.now()}.jpg`, mimeType: asset.mimeType || 'image/jpeg', size: asset.fileSize });
      }
    } catch (err) {
      showToast({ tone: 'error', title: 'Camera error', message: err?.message || 'Could not take photo.' });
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
      <View style={[styles.actionSheetOverlay, { backgroundColor: theme.scheme === 'dark' ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.3)' }]} onTouchStart={closeActionSheet}>
        <View style={[styles.actionSheet, { backgroundColor: sheetBg }]} onTouchStart={(e) => e.stopPropagation()}>
          <Text variant="title" color={sheetText} style={styles.actionSheetTitle}>
            Add Study Material
          </Text>
          <Pressable style={styles.actionItem} onPress={() => { closeActionSheet(); takePhoto(); }}>
            <Ionicons name="camera-outline" size={22} color={theme.colors.primary} style={styles.actionIcon} />
            <Text variant="body" color={theme.colors.textHeading}>Take a Photo</Text>
          </Pressable>
          <Pressable style={styles.actionItem} onPress={() => { closeActionSheet(); pickImage('library'); }}>
            <Ionicons name="image-outline" size={22} color={theme.colors.primary} style={styles.actionIcon} />
            <Text variant="body" color={theme.colors.textHeading}>Choose from Gallery</Text>
          </Pressable>
          <Pressable style={styles.actionItem} onPress={() => { closeActionSheet(); pickDocument(); }}>
            <Ionicons name="document-outline" size={22} color={theme.colors.primary} style={styles.actionIcon} />
            <Text variant="body" color={theme.colors.textHeading}>Choose Document (PDF, DOCX, TXT)</Text>
          </Pressable>
          <Pressable style={[styles.actionItem, styles.actionCancel]} onPress={closeActionSheet}>
            <Text variant="body" color={theme.colors.danger}>Cancel</Text>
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
            style={[
              styles.searchInput,
              { color: colors.textHeading, fontFamily: theme.fontFamilies.body },
            ]}
          />
          <Ionicons name="mic-outline" size={18} color={colors.primary} />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {subjects.map((s) => (
            <Chip
              key={s.key}
              label={s.label}
              count={s.count}
              active={activeSubject === s.key}
              onPress={() => setActiveSubject(s.key)}
            />
          ))}
        </ScrollView>
        <View style={styles.sortRow}>
          <Badge label="↕  Sort: Recently opened  ⌄" tone="neutral" />
          <View style={styles.viewToggle}>
            <Ionicons name="list" size={18} color={colors.textHeading} />
            <Ionicons name="grid-outline" size={18} color={colors.textMuted} />
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <IngestionBanner />
        {notes.length > 0 ? (
          <>
            {notes.slice(0, 2).map((n) => (
              <NoteCard
                key={n.id}
                note={n}
                onDelete={() => handleDelete(n.id)}
                onRename={handleOpenRename}
                onAction={handleStudyNote}
              />
            ))}
            <WeeklyRecap />
            {notes.slice(2).map((n) => (
              <NoteCard
                key={n.id}
                note={n}
                onDelete={() => handleDelete(n.id)}
                onRename={handleOpenRename}
                onAction={handleStudyNote}
              />
            ))}
          </>
        ) : (
          <View style={styles.emptyWrap}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceAlt }]}>
              <Ionicons name="document-text-outline" size={40} color={colors.textMuted} />
            </View>
            <Text variant="title" color={colors.textHeading} style={styles.emptyTitle}>
              No notes yet
            </Text>
            <Text variant="body" color={colors.textMuted} style={styles.emptySub}>
              Upload a PDF, DOCX, TXT, or image to get started. AI indexing happens automatically.
            </Text>
          </View>
        )}
        <View
          style={[
            styles.supported,
            { backgroundColor: colors.primarySoft, borderRadius: theme.radii.card },
          ]}
        >
          <Text variant="labelSm" color={colors.textBody}>
            📄 PDF • 📄 DOCX • 📄 TXT
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            Supports PDF, DOCX, TXT up to 50MB
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            Images (JPG, PNG, WEBP) via camera/gallery also supported
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            End-to-end encrypted • AI indexing happens securely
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
        visible={renameModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameModalVisible(false)}
      >
        <Pressable
          style={styles.renameBackdrop}
          onPress={() => setRenameModalVisible(false)}
        >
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
        <View style={[styles.progressBanner, { backgroundColor: colors.primarySoft }]} pointerEvents="none">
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

      {uploadError && (
        <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft }]} pointerEvents="none">
          <Text variant="labelSm" color={colors.danger}>
            Upload failed: {uploadError}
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
  viewToggle: { flexDirection: 'row', gap: 12 },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 140, gap: 12 },
  emptyWrap: { alignItems: 'center', gap: 12, paddingVertical: 60 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { marginTop: 8 },
  emptySub: { textAlign: 'center', paddingHorizontal: 40 },
  supported: { alignItems: 'center', gap: 4, padding: 16 },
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
  actionCancel: { borderTopWidth: 1, borderTopColor: '#E5E9F2', marginTop: 4, justifyContent: 'center' },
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
  errorBanner: {
    position: 'absolute',
    bottom: 80,
    left: 16,
    right: 16,
    padding: 12,
    borderRadius: 12,
  },
});
