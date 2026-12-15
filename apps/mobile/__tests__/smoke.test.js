import { getFirebaseClientConfig } from '../src/services/firebase/client';

describe('mobile environment smoke test', () => {
  it('has a working test runner', () => {
    expect(true).toBe(true);
  });

  it('placeholder Firebase config raises a clear error when unconfigured', () => {
    expect(() => getFirebaseClientConfig()).toThrow(/Firebase client configuration is incomplete/);
  });
});
