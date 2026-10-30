import { screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { AdminProtectedRoute } from '../AdminProtectedRoute';
import { renderWithProviders } from '@/test/utils';

describe('AdminProtectedRoute', () => {
  const TestAdminApp = () => (
    <Routes>
      <Route path="/admin/login" element={<div>Admin Login Screen</div>} />
      <Route element={<AdminProtectedRoute />}>
        <Route path="/admin/dashboard" element={<div>Admin Confidential Dashboard</div>} />
      </Route>
    </Routes>
  );

  it('shows loading spinner when auth session is hydrating', () => {
    renderWithProviders(<TestAdminApp />, {
      preloadedState: { auth: { isHydrating: true, isAuthenticated: false } },
      routerInitialEntries: ['/admin/dashboard'],
    });

    expect(screen.getByText(/verifying administrator session/i)).toBeInTheDocument();
    expect(screen.queryByText(/admin confidential dashboard/i)).not.toBeInTheDocument();
  });

  it('redirects to /admin/login when user is not authenticated', () => {
    renderWithProviders(<TestAdminApp />, {
      preloadedState: { auth: { isHydrating: false, isAuthenticated: false } },
      routerInitialEntries: ['/admin/dashboard'],
    });

    expect(screen.getByText(/admin login screen/i)).toBeInTheDocument();
    expect(screen.queryByText(/admin confidential dashboard/i)).not.toBeInTheDocument();
  });

  it('renders restricted access screen when user is authenticated but not staff', () => {
    renderWithProviders(<TestAdminApp />, {
      preloadedState: {
        auth: {
          isHydrating: false,
          isAuthenticated: true,
          user: {
            id: 10,
            email: 'customer@example.com',
            full_name: 'Regular Customer',
            is_staff: false,
            is_superuser: false,
          },
        },
      },
      routerInitialEntries: ['/admin/dashboard'],
    });

    expect(screen.getByText(/restricted admin area/i)).toBeInTheDocument();
    expect(screen.getByText(/does not have staff privileges/i)).toBeInTheDocument();
    expect(screen.queryByText(/admin confidential dashboard/i)).not.toBeInTheDocument();
  });

  it('allows access to admin dashboard when user is staff', () => {
    renderWithProviders(<TestAdminApp />, {
      preloadedState: {
        auth: {
          isHydrating: false,
          isAuthenticated: true,
          user: {
            id: 1,
            email: 'admin@yoshop.et',
            full_name: 'Store Manager',
            is_staff: true,
            is_superuser: false,
          },
        },
      },
      routerInitialEntries: ['/admin/dashboard'],
    });

    expect(screen.getByText(/admin confidential dashboard/i)).toBeInTheDocument();
  });
});
