import { useEffect } from 'react';
import { useLazyGetCurrentUserQuery, useRefreshTokenMutation } from '@/services/authApi';
import { useAppDispatch } from '@/store/hooks';
import { clearCredentials, setCredentials } from '@/store/slices/authSlice';

export const useAuthBootstrap = () => {
  const dispatch = useAppDispatch();
  const [getCurrentUser] = useLazyGetCurrentUserQuery();
  const [refreshToken] = useRefreshTokenMutation();

  useEffect(() => {
    let isMounted = true;

    const bootstrapAuth = async () => {
      try {
        // Step 1: Try to get current user directly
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
          // If both fail, user is genuinely unauthenticated or session expired
          if (isMounted) {
            dispatch(clearCredentials());
          }
        }
      }
    };

    bootstrapAuth();

    return () => {
      isMounted = false;
    };
  }, [dispatch, getCurrentUser, refreshToken]);
};
