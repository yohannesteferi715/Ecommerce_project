import { useEffect, useRef } from 'react';
import { useLazyGetCurrentUserQuery, useRefreshTokenMutation } from '@/services/authApi';
import { useAppDispatch } from '@/store/hooks';
import { clearCredentials, setCredentials, setHydrating } from '@/store/slices/authSlice';

export const useAuthBootstrap = () => {
  const dispatch = useAppDispatch();
  const [getCurrentUser] = useLazyGetCurrentUserQuery();
  const [refreshToken] = useRefreshTokenMutation();
  const hasRunRef = useRef(false);

  useEffect(() => {
    if (hasRunRef.current) return;
    hasRunRef.current = true;
    let isMounted = true;

    // Safety timeout: ensure hydrating spinner never hangs longer than 4 seconds
    const timeoutId = setTimeout(() => {
      if (isMounted) {
        dispatch(setHydrating(false));
      }
    }, 4000);

    const bootstrapAuth = async () => {
      try {
        // Step 1: Try to get current user directly from HttpOnly cookie
        const user = await getCurrentUser().unwrap();
        if (isMounted) {
          dispatch(setCredentials(user));
        }
      } catch {
        // Step 2: If current user failed (e.g. 401 token expired), attempt token refresh
        try {
          await refreshToken().unwrap();
          // Step 3: If token refresh succeeded, retry getting current user
          const user = await getCurrentUser().unwrap();
          if (isMounted) {
            dispatch(setCredentials(user));
          }
        } catch {
          // If both fail, user is unauthenticated or session expired
          if (isMounted) {
            dispatch(clearCredentials());
          }
        }
      } finally {
        clearTimeout(timeoutId);
        if (isMounted) {
          dispatch(setHydrating(false));
        }
      }
    };

    bootstrapAuth();

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [dispatch, getCurrentUser, refreshToken]);
};
