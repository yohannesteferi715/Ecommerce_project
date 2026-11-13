import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '@/store';
import { router } from '@/router';
import { useAuthBootstrap } from '@/hooks/useAuthBootstrap';
import { ThemeProvider } from '@/context/ThemeContext';

const AuthInitializer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Bootstrap authentication session from HttpOnly cookies globally on initial app mount
  useAuthBootstrap();
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <AuthInitializer>
          <RouterProvider router={router} />
        </AuthInitializer>
      </ThemeProvider>
    </Provider>
  );
};

export default App;
