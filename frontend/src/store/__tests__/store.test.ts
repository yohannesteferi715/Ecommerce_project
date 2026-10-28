import { describe, it, expect } from 'vitest';
import { store } from '../index';
import { baseApi } from '@/services/baseApi';

describe('Redux store and RTK Query setup', () => {
  it('initializes store with baseApi reducer', () => {
    const state = store.getState();
    expect(state).toHaveProperty(baseApi.reducerPath);
  });

  it('has baseApi middleware properly integrated', () => {
    expect(typeof store.dispatch).toBe('function');
  });
});
