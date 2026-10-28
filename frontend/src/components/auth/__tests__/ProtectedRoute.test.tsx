import { screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../ProtectedRoute';
import { renderWithProviders } from '@/test/utils';

describe('ProtectedRoute', () => {
  const TestApp = () => (
    <Routes>
      <Route path="/login" element={<div>Login Page</div>} />
      <Route element={<ProtectedRoute />}>
        <Route path="/protected" element={<div>Protected Secret Content</div>} />
      </Route>
    </Routes>
  );

  it('shows loading state when session is hydrating', () => {
    renderWithProviders(<TestApp />, {
      preloadedState: { auth: { isHydrating: true, isAuthenticated: false } },
      routerInitialEntries: ['/protected'],
    });

    expect(screen.getByText(/checking your account session.../i)).toBeInTheDocument();
    expect(screen.queryByText(/protected secret content/i)).not.toBeInTheDocument();
  });

  it('redirects to /login when unauthenticated', () => {
    renderWithProviders(<TestApp />, {
      preloadedState: { auth: { isHydrating: false, isAuthenticated: false } },
      routerInitialEntries: ['/protected'],
    });

    expect(screen.getByText(/login page/i)).toBeInTheDocument();
    expect(screen.queryByText(/protected secret content/i)).not.toBeInTheDocument();
  });

  it('renders protected child content when authenticated', () => {
    renderWithProviders(<TestApp />, {
      preloadedState: {
        auth: {
          isHydrating: false,
          isAuthenticated: true,
          user: { email: 'user@example.com', full_name: 'Test' },
        },
      },
      routerInitialEntries: ['/protected'],
    });

    expect(screen.getByText(/protected secret content/i)).toBeInTheDocument();
  });
});
