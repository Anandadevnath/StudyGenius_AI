import { toTimestampMillis } from '../../utils/datetime';

export function getNoteFileType(note = {}) {
  const fileType = note.fileType || '';
  if (fileType.includes('/')) {
    if (fileType === 'application/pdf') return 'PDF';
    if (fileType === 'text/plain') return 'TXT';
    if (fileType.includes('wordprocessingml')) return 'DOCX';
    const subtype = fileType.split('/').pop();
    return subtype === 'jpeg' ? 'JPG' : subtype.toUpperCase();
  }
  if (fileType) return fileType.toUpperCase();

  const filename = note.title || note.name || note.filePath || '';
  const extension = filename.split('.').pop();
  return extension && extension !== filename ? extension.toUpperCase() : 'FILE';
}

export function getNoteCategory(note) {
  return (note.subject || note.course || getNoteFileType(note)).trim();
}

export function getLibraryFilters(notes, bookmarkedIds = []) {
  const counts = new Map();
  notes.forEach((note) => {
    const label = getNoteCategory(note);
    const key = label.toLowerCase();
    const current = counts.get(key);
    counts.set(key, { key, label, count: (current?.count || 0) + 1 });
  });
  const saved = notes.filter((note) => bookmarkedIds.includes(note.noteId ?? note.id)).length;

  return [
    { key: 'all', label: 'All', count: notes.length },
    { key: 'saved', label: 'Saved', count: saved },
    // A single category (e.g. every note is a JPG) would only repeat "All".
    ...(counts.size > 1
      ? Array.from(counts.values()).sort((left, right) => left.label.localeCompare(right.label))
      : []),
  ];
}

export function filterAndSortNotes(notes, searchQuery, activeCategory, sortBy, bookmarkedIds = []) {
  const query = searchQuery.trim().toLocaleLowerCase();
  const filtered = notes.filter((note) => {
    const categoryMatches =
      activeCategory === 'all' ||
      (activeCategory === 'saved'
        ? bookmarkedIds.includes(note.noteId ?? note.id)
        : getNoteCategory(note).toLocaleLowerCase() === activeCategory);
    // File type is not searchable text: "image" would match every photo.
    const searchableText = [note.title, note.subject, note.course, note.name]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase();
    return categoryMatches && (!query || searchableText.includes(query));
  });

  const byTitle = (left, right) => (left.title || '').localeCompare(right.title || '');
  const bySize = (left, right) => (right.size || 0) - (left.size || 0);
  const byNewest = (left, right) => toTimestampMillis(right.createdAt) - toTimestampMillis(left.createdAt);
  const order = {
    title: byTitle,
    titleDesc: (l, r) => byTitle(r, l),
    size: bySize,
    sizeAsc: (l, r) => bySize(r, l),
    oldest: (l, r) => byNewest(r, l),
  }[sortBy];
  return filtered.sort(order ?? byNewest);
}
