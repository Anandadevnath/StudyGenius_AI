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

export function getLibraryFilters(notes) {
  const counts = new Map();
  notes.forEach((note) => {
    const label = getNoteCategory(note);
    const key = label.toLowerCase();
    const current = counts.get(key);
    counts.set(key, { key, label, count: (current?.count || 0) + 1 });
  });

  return [
    { key: 'all', label: 'All', count: notes.length },
    ...Array.from(counts.values()).sort((left, right) => left.label.localeCompare(right.label)),
  ];
}

function getTimestamp(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.toDate === 'function') return value.toDate().getTime();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

export function filterAndSortNotes(notes, searchQuery, activeCategory, sortBy) {
  const query = searchQuery.trim().toLocaleLowerCase();
  const filtered = notes.filter((note) => {
    const categoryMatches = activeCategory === 'all'
      || getNoteCategory(note).toLocaleLowerCase() === activeCategory;
    const searchableText = [note.title, note.subject, note.course, note.fileType, note.name]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase();
    return categoryMatches && (!query || searchableText.includes(query));
  });

  return filtered.sort((left, right) => {
    if (sortBy === 'title') return (left.title || '').localeCompare(right.title || '');
    if (sortBy === 'size') return (right.size || 0) - (left.size || 0);
    return getTimestamp(right.createdAt) - getTimestamp(left.createdAt);
  });
}