import {
  filterAndSortNotes,
  getLibraryFilters,
  getNoteCategory,
  getNoteFileType,
} from '../../src/features/library/libraryUtils';

const notes = [
  { id: 'pdf', title: 'Biology notes', fileType: 'application/pdf', size: 2048 },
  { id: 'txt', title: 'Physics formulas', fileType: 'text/plain', size: 1024 },
  { id: 'course', title: 'Cell structure', course: 'Biology', fileType: 'image/png', size: 4096 },
];

describe('libraryUtils', () => {
  it('derives file types and categories from stored metadata', () => {
    expect(getNoteFileType(notes[0])).toBe('PDF');
    expect(getNoteFileType(notes[1])).toBe('TXT');
    expect(getNoteCategory(notes[2])).toBe('Biology');
    expect(getLibraryFilters(notes, ['pdf'])).toEqual([
      { key: 'all', label: 'All', count: 3 },
      { key: 'saved', label: 'Saved', count: 1 },
      { key: 'biology', label: 'Biology', count: 1 },
      { key: 'pdf', label: 'PDF', count: 1 },
      { key: 'txt', label: 'TXT', count: 1 },
    ]);
  });

  it('filters by query and category, then sorts by the selected field', () => {
    const results = filterAndSortNotes(notes, 'notes', 'pdf', 'title');
    expect(results.map((note) => note.id)).toEqual(['pdf']);
    expect(filterAndSortNotes(notes, '', 'all', 'size').map((note) => note.id)).toEqual([
      'course',
      'pdf',
      'txt',
    ]);
  });

  it('hides category chips when every note shares one category', () => {
    const photos = [
      { id: 'a', title: 'A', fileType: 'image/jpeg' },
      { id: 'b', title: 'B', fileType: 'image/jpeg' },
    ];
    expect(getLibraryFilters(photos).map((filter) => filter.key)).toEqual(['all', 'saved']);
  });

  it('filters saved notes and does not search by raw file type', () => {
    expect(filterAndSortNotes(notes, '', 'saved', 'title', ['txt']).map((n) => n.id)).toEqual([
      'txt',
    ]);
    expect(filterAndSortNotes(notes, 'image', 'all', 'title')).toEqual([]);
  });

  it('supports reversed sort orders', () => {
    expect(filterAndSortNotes(notes, '', 'all', 'titleDesc').map((n) => n.id)).toEqual(['txt', 'pdf', 'course'].sort((a, b) => notes.find((n) => n.id === b).title.localeCompare(notes.find((n) => n.id === a).title)));
    expect(filterAndSortNotes(notes, '', 'all', 'sizeAsc').map((n) => n.id)).toEqual(['txt', 'pdf', 'course']);
  });
});
