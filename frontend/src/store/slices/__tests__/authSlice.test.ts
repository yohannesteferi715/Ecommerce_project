import { describe, it, expect } from 'vitest';
import authReducer, {
  setCredentials,
  clearCredentials,
  setHydrating,
  AuthState,
} from '../authSlice';

describe('authSlice', () => {
  const initial: AuthState = {
    user: null,
    isAuthenticated: false,
    isHydrating: true,
  };

  it('handles setCredentials correctly', () => {
    const user = { email: 'test@example.com', full_name: 'Test User' };
    const state = authReducer(initial, setCredentials(user));
    expect(state.user).toEqual(user);
    expect(state.isAuthenticated).toBe(true);
    expect(state.isHydrating).toBe(false);
  });

  it('handles clearCredentials correctly', () => {
    const loggedIn: AuthState = {
      user: { email: 'test@example.com', full_name: 'Test User' },
      isAuthenticated: true,
      isHydrating: false,
    };
    const state = authReducer(loggedIn, clearCredentials());
    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
    expect(state.isHydrating).toBe(false);
  });

  it('handles setHydrating', () => {
    const state = authReducer(initial, setHydrating(false));
    expect(state.isHydrating).toBe(false);
  });
});
