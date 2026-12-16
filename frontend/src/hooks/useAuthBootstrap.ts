import { useEffect } from 'react';
import { useLazyGetCurrentUserQuery, useRefreshTokenMutation } from '@/services/authApi';
import { useAppDispatch } from '@/store/hooks';
import { clearCredentials, setCredentials, setHydrating } from '@/store/slices/authSlice';

export const useAuthBootstrap = () => {
  const dispatch = useAppDispatch();
  const [getCurrentUser] = useLazyGetCurrentUserQuery();
  const [refreshToken] = useRefreshTokenMutation();

  useEffect(() => {
    let cancelled = false;

    // Safety timeout: allow slow cold starts (e.g., Render free tier wake-up)
    // before resolving session hydration state.
    const timeoutId = setTimeout(() => {
      if (!cancelled) {
        dispatch(setHydrating(false));
      }
    }, 25000);

    const bootstrapAuth = async () => {
      try {
        // Step 1: Try to get current user directly from HttpOnly cookie
        const user = await getCurrentUser().unwrap();
        if (!cancelled) {
          dispatch(setCredentials(user));
        }
      } catch {
        // Step 2: If current user failed (e.g. 401 token expired), attempt token refresh
        try {
          await refreshToken().unwrap();
          // Step 3: If token refresh succeeded, retry getting current user
          const user = await getCurrentUser().unwrap();
          if (!cancelled) {
            dispatch(setCredentials(user));
          }
        } catch {
          // If both fail, user is unauthenticated or session expired
          if (!cancelled) {
            dispatch(clearCredentials());
          }
        }
      } finally {
        clearTimeout(timeoutId);
        if (!cancelled) {
          dispatch(setHydrating(false));
        }
      }
    };

    bootstrapAuth();

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [dispatch, getCurrentUser, refreshToken]);
};
