/* eslint-disable import/first */
jest.mock('../../src/services/api/client', () => ({
  apiRequest: jest.fn(),
}));

import { apiRequest } from '../../src/services/api/client';
import { generateStudyPlan, validateStudyPlanResponse } from '../../src/services/api/studyPlan';

const request = {
  topics: ['Cell structure', 'Genetics'],
  startDate: '2026-12-04',
  examDate: '2026-12-10',
  availableMinutesPerDay: 90,
};
const plan = {
  sessions: [
    { date: '2026-12-05', title: 'Review organelles', topic: 'Cell structure', durationMinutes: 45 },
    { date: '2026-12-06', title: 'Practice inheritance', topic: 'Genetics', durationMinutes: 60 },
  ],
};

describe('study plan API', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sends plan constraints to the authenticated backend and validates the reply', async () => {
    apiRequest.mockResolvedValue({ plan });
    await expect(generateStudyPlan(request)).resolves.toEqual(plan);
    expect(apiRequest).toHaveBeenCalledWith(expect.objectContaining({
      path: '/api/ai/plan',
      method: 'POST',
      body: request,
    }));
  });

  it('rejects AI sessions outside the dates, topics, or daily time limit', () => {
    expect(() => validateStudyPlanResponse({
      sessions: [{ ...plan.sessions[0], date: '2026-12-11' }, plan.sessions[1]],
    }, request)).toThrow(/outside your dates or topics/);
    expect(() => validateStudyPlanResponse({
      sessions: [plan.sessions[0], { ...plan.sessions[1], date: plan.sessions[0].date, durationMinutes: 60 }],
    }, request)).toThrow(/more study time than you have available/);
  });

  it('rejects an empty topic request before making a network call', async () => {
    await expect(generateStudyPlan({ ...request, topics: [] })).rejects.toThrow(/between 1 and 12/);
    expect(apiRequest).not.toHaveBeenCalled();
  });
});
