import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { User } from '@/types/auth';
import type { RootState } from '../index';

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isHydrating: boolean;
}

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isHydrating: true,
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
      state.isAuthenticated = true;
      state.isHydrating = false;
    },
    clearCredentials: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.isHydrating = false;
    },
    setHydrating: (state, action: PayloadAction<boolean>) => {
      state.isHydrating = action.payload;
    },
  },
});

export const { setCredentials, clearCredentials, setHydrating } =
  authSlice.actions;

export const selectCurrentUser = (state: RootState) => state.auth.user;
export const selectIsAuthenticated = (state: RootState) =>
  state.auth.isAuthenticated;
export const selectIsHydrating = (state: RootState) => state.auth.isHydrating;

export default authSlice.reducer;
