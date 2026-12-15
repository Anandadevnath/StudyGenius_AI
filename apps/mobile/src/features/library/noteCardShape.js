import { getNoteFileType } from './libraryUtils';
import { formatBytes } from '../../utils/format';
import { relativeTime } from '../../utils/datetime';

/** A badge only for notes that need attention; a healthy upload needs none. */
function getNoteBadge(note) {
  if (note.pendingSync) return { label: 'Syncing', tone: 'ai' };
  if (note.status === 'processing') return { label: 'Processing', tone: 'ai' };
  if (note.status === 'error') return { label: 'Needs attention', tone: 'danger' };
  return null;
}

/** Maps a stored note into the plain shape the Library cards and sheets use. */
export function toNoteCardShape(note) {
  const label = getNoteFileType(note);
  const mime = String(note.fileType || '');
  const title = note.title || 'Untitled';
  const isImage = mime.startsWith('image/');
  const isText = mime === 'text/plain' || title.toLowerCase().endsWith('.txt');
  const parts = [label, note.size ? formatBytes(note.size) : null, note.createdAt ? relativeTime(note.createdAt) : null];
  return {
    id: note.noteId ?? note.id,
    title,
    subject: note.subject || note.course || null,
    meta: parts.filter(Boolean).join(' · '),
    kind: isImage ? 'image' : isText ? 'text' : mime === 'application/pdf' ? 'pdf' : 'file',
    isImage,
    isText,
    downloadUrl: note.downloadUrl,
    thumbnailUrl: isImage ? note.downloadUrl : undefined,
    size: note.size || 0,
    badge: getNoteBadge(note),
  };
}

export default toNoteCardShape;
