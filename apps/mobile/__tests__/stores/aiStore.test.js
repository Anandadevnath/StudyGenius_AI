import { apiRequest } from '../../src/services/api/client';
import {
  validateSummaryInput,
  validateSummaryResponse,
  SUMMARY_CONTENT_MAX,
} from '../../src/services/api/summary';
import { createSummary, listSummaries, deleteSummary } from '../../src/services/firebase/summaries';
import {
  addSummaryDeletion,
  getSummaryDeletions,
  removeSummaryDeletion,
} from '../../src/services/database/cache';
import { useAuthStore } from '../../src/stores/authStore';
import { useAiStore } from '../../src/stores/aiStore';

jest.mock('../../src/services/api/client', () => ({
  apiRequest: jest.fn(),
  ApiError: class ApiError extends Error {
    constructor(message, status, code) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
    }
  },
}));

jest.mock('../../src/services/firebase/summaries', () => ({
  createSummary: jest.fn(),
  listSummaries: jest.fn(),
  deleteSummary: jest.fn(),
}));

jest.mock('../../src/stores/authStore', () => ({
  useAuthStore: {
    getState: jest.fn(() => ({ user: { uid: 'user-1', email: 'a@b.com' } })),
  },
}));

jest.mock('../../src/services/database/cache', () => ({
  addSummaryDeletion: jest.fn().mockResolvedValue(),
  getSummaryDeletions: jest.fn().mockResolvedValue([]),
  removeSummaryDeletion: jest.fn().mockResolvedValue(),
}));

const validSummary = {
  title: 'Raft Consensus',
  executiveSummary: 'Raft achieves consensus via leader election and log replication.',
  keyPoints: [
    {
      n: 1,
      title: 'Leader Election',
      body: 'Nodes use randomized election timeouts to avoid split votes.',
      chips: ['Quorum'],
    },
  ],
  definition: { term: 'Quorum', body: 'Majority of nodes (N/2 + 1).' },
};

describe('summary validation', () => {
  it('rejects empty content', () => {
    expect(validateSummaryInput({ content: '   ' }).valid).toBe(false);
  });

  it('rejects content exceeding max length', () => {
    const res = validateSummaryInput({ content: 'a'.repeat(SUMMARY_CONTENT_MAX + 1) });
    expect(res.valid).toBe(false);
  });

  it('accepts valid input', () => {
    expect(
      validateSummaryInput({ content: 'Raft notes', title: 'CS401', style: 'concise' }),
    ).toEqual({
      valid: true,
    });
  });

  it('rejects malformed AI summary response', () => {
    expect(() => validateSummaryResponse(null)).toThrow();
    expect(() => validateSummaryResponse({ title: 'T' })).toThrow();
    expect(() =>
      validateSummaryResponse({ title: 'T', executiveSummary: 'E', keyPoints: [] }),
    ).toThrow();
  });

  it('accepts valid AI summary response', () => {
    expect(validateSummaryResponse(validSummary)).toEqual(validSummary);
  });
});

describe('useAiStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getSummaryDeletions.mockResolvedValue([]);
    useAuthStore.getState.mockReturnValue({ user: { uid: 'user-1', email: 'a@b.com' } });
    useAiStore.getState().reset();
    useAiStore.setState({
      summary: null,
      style: 'concise',
      lastInput: null,
      status: 'idle',
      error: null,
      saving: false,
      savedSummaryId: null,
      savedSummaries: [],
      savedStatus: 'idle',
    });
  });

  it('generates and stores a valid summary', async () => {
    apiRequest.mockResolvedValueOnce({ summary: validSummary });

    const result = await useAiStore
      .getState()
      .generateSummary({ content: 'Raft notes', title: 'Raft', style: 'concise' });

    expect(result).toEqual(validSummary);
    expect(useAiStore.getState().status).toBe('success');
    expect(useAiStore.getState().summary).toEqual(validSummary);
  });

  it('sets error state on failure and retries with lastInput', async () => {
    apiRequest.mockRejectedValueOnce(new Error('Network error'));

    await expect(
      useAiStore.getState().generateSummary({ content: 'Raft notes', style: 'comprehensive' }),
    ).rejects.toThrow('Network error');

    expect(useAiStore.getState().status).toBe('error');
    expect(useAiStore.getState().error).toBe('Network error');

    apiRequest.mockResolvedValueOnce({ summary: validSummary });
    await useAiStore.getState().retry();
    expect(useAiStore.getState().status).toBe('success');
    expect(apiRequest).toHaveBeenLastCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ content: 'Raft notes', style: 'comprehensive' }),
      }),
    );
  });

  it('saves summary for signed-in user and rejects when signed out', async () => {
    useAiStore.setState({ summary: validSummary, status: 'success' });
    createSummary.mockResolvedValueOnce({
      summaryId: 'sum_1',
      ownerUid: 'user-1',
      title: 'Raft Consensus',
      summaryData: validSummary,
    });

    const saved = await useAiStore.getState().saveSummary();
    expect(saved.title).toBe('Raft Consensus');
    expect(createSummary).toHaveBeenCalledTimes(1);
    expect(useAiStore.getState().savedSummaries).toHaveLength(1);

    useAuthStore.getState.mockReturnValueOnce({ user: null });
    await expect(useAiStore.getState().saveSummary()).rejects.toThrow('signed in');
  });

  it('loads, selects, and deletes saved summaries', async () => {
    const item = { id: 'sum_1', title: 'Raft Consensus', summaryData: validSummary };
    listSummaries.mockResolvedValueOnce({ summaries: [item], cursor: null });

    await useAiStore.getState().loadSummaries('user-1');
    expect(useAiStore.getState().savedSummaries).toEqual([item]);

    useAiStore.getState().selectSavedSummary(item);
    expect(useAiStore.getState().summary).toEqual(validSummary);
    expect(useAiStore.getState().savedSummaryId).toBe('sum_1');

    deleteSummary.mockResolvedValueOnce();
    await useAiStore.getState().deleteSavedSummary('sum_1');
    expect(useAiStore.getState().savedSummaries).toEqual([]);
    expect(addSummaryDeletion).toHaveBeenCalledWith('user-1', 'sum_1');
  });

  it('keeps a saved summary hidden when the delete fails', async () => {
    const item = { id: 'sum_1', title: 'Raft Consensus', summaryData: validSummary };
    useAiStore.setState({ savedSummaries: [item] });
    deleteSummary.mockRejectedValueOnce(new Error('offline'));

    await useAiStore.getState().deleteSavedSummary('sum_1');

    expect(useAiStore.getState().savedSummaries).toEqual([]);
    expect(addSummaryDeletion).toHaveBeenCalledWith('user-1', 'sum_1');
  });

  it('load hides and retries a summary with a persisted deletion intent', async () => {
    const item = { id: 'sum_1', title: 'Raft Consensus', summaryData: validSummary };
    getSummaryDeletions.mockResolvedValue(['sum_1']);
    listSummaries.mockResolvedValueOnce({ summaries: [item], cursor: null });
    deleteSummary.mockResolvedValueOnce();

    const summaries = await useAiStore.getState().loadSummaries('user-1');
    await new Promise((resolve) => setImmediate(resolve));

    expect(summaries).toEqual([]);
    expect(useAiStore.getState().savedSummaries).toEqual([]);
    expect(deleteSummary).toHaveBeenCalledWith('sum_1');
    expect(removeSummaryDeletion).toHaveBeenCalledWith('user-1', 'sum_1');
  });

  it('ignores a slow summary that arrives after the user cleared', async () => {
    let finish;
    apiRequest.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const pending = useAiStore.getState().generateSummary({ content: 'Notes', style: 'concise' });
    useAiStore.getState().clear();
    finish({ summary: validSummary });
    expect(await pending).toBeNull();
    expect(useAiStore.getState()).toMatchObject({ summary: null, status: 'idle' });
  });
});
