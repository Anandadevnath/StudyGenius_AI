import { getDocs } from 'firebase/firestore';

import { listOwnedNewestFirst } from '../../src/services/firebase/firestoreUtils';

jest.mock('firebase/firestore', () => ({
  collection: jest.fn((_db, name) => ({ name })),
  getDocs: jest.fn(),
  limit: jest.fn((n) => ({ limit: n })),
  orderBy: jest.fn(),
  query: jest.fn((...args) => args),
  startAfter: jest.fn(),
  where: jest.fn(),
}));
jest.mock('../../src/services/firebase/client', () => ({ getFirebaseFirestore: () => ({}) }));

const snapshot = (ids) => ({ docs: ids.map((id) => ({ id, data: () => ({ createdAt: id }) })) });

describe('listOwnedNewestFirst', () => {
  beforeEach(() => getDocs.mockReset());

  it('returns a page and the next cursor when the page is full', async () => {
    getDocs.mockResolvedValueOnce(snapshot([3, 2]));
    const result = await listOwnedNewestFirst('pages', 'u1', { pageSize: 2 });
    expect(result.docs.map((d) => d.id)).toEqual([3, 2]);
    expect(result.cursor).not.toBeNull();
  });

  it('has no cursor on a short page or when unpaged', async () => {
    getDocs.mockResolvedValueOnce(snapshot([1]));
    expect((await listOwnedNewestFirst('short', 'u1', { pageSize: 2 })).cursor).toBeNull();
    getDocs.mockResolvedValueOnce(snapshot([1, 2]));
    expect((await listOwnedNewestFirst('all', 'u1')).cursor).toBeNull();
  });

  it('falls back to a client-sorted list once and remembers the missing index', async () => {
    const missing = Object.assign(new Error('The query requires an index'), { code: 'failed-precondition' });
    getDocs.mockRejectedValueOnce(missing).mockResolvedValueOnce(snapshot([1, 2]));
    const first = await listOwnedNewestFirst('noindex', 'u1', { pageSize: 5 });
    expect(first.docs.map((d) => d.id)).toEqual([2, 1]);
    getDocs.mockResolvedValueOnce(snapshot([1, 2]));
    await listOwnedNewestFirst('noindex', 'u1', { pageSize: 5 });
    expect(getDocs).toHaveBeenCalledTimes(3);
  });

  it('rethrows other errors', async () => {
    getDocs.mockRejectedValueOnce(new Error('boom'));
    await expect(listOwnedNewestFirst('err', 'u1')).rejects.toThrow('boom');
  });
});
