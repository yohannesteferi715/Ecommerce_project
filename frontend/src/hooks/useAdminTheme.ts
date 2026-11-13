import { useTheme } from '@/context/ThemeContext';
export type { ThemeMode } from '@/context/ThemeContext';

/**
 * useAdminTheme hook — reuses the global ThemeContext so theme state
 * remains unified and reactive across both admin and client storefront.
 */
export const useAdminTheme = () => {
  const { theme, toggleTheme } = useTheme();
  return { theme, toggleTheme };
};
