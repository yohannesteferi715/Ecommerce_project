import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ProductListPage } from '@/pages/ProductListPage';
import { ProductDetailPage } from '@/pages/ProductDetailPage';
import { CartPage } from '@/pages/CartPage';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { OrderConfirmationPage } from '@/pages/OrderConfirmationPage';
import { AccountPage } from '@/pages/AccountPage';
import { OrderHistoryPage } from '@/pages/OrderHistoryPage';
import { OrderDetailPage } from '@/pages/OrderDetailPage';
import { PaymentReturnPage } from '@/pages/PaymentReturnPage';
import { InfoPage } from '@/pages/InfoPage';
import { DealsPage } from '@/pages/DealsPage';
import { AIAssistantPage } from '@/pages/AIAssistantPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { OAuthCallbackPage } from '@/pages/OAuthCallbackPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { GuestOnlyRoute } from '@/components/auth/GuestOnlyRoute';

// Admin imports
import { AdminProtectedRoute } from '@/components/admin/AdminProtectedRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminProductsPage } from '@/pages/admin/AdminProductsPage';
import { AdminProductFormPage } from '@/pages/admin/AdminProductFormPage';
import { AdminCategoriesPage } from '@/pages/admin/AdminCategoriesPage';
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage';
import { AdminOrderDetailPage } from '@/pages/admin/AdminOrderDetailPage';
import { AdminReviewsPage } from '@/pages/admin/AdminReviewsPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminBannersPage } from '@/pages/admin/AdminBannersPage';
import { AdminBrandingPage } from '@/pages/admin/AdminBrandingPage';
import { AdminDealsPage } from '@/pages/admin/AdminDealsPage';
import { AdminDealDetailPage } from '@/pages/admin/AdminDealDetailPage';
import { AdminKnowledgeBasePage } from '@/pages/admin/AdminKnowledgeBasePage';

export const router = createBrowserRouter([
  // Admin Login route (outside customer AppLayout)
  {
    path: '/admin/login',
    element: <AdminLoginPage />,
  },

  // Protected Admin Portal routes
  {
    path: '/admin',
    element: <AdminProtectedRoute />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          {
            index: true,
            element: <Navigate to="/admin/dashboard" replace />,
          },
          {
            path: 'dashboard',
            element: <AdminDashboardPage />,
          },
          {
            path: 'products',
            element: <AdminProductsPage />,
          },
          {
            path: 'products/new',
            element: <AdminProductFormPage />,
          },
          {
            path: 'products/:slug/edit',
            element: <AdminProductFormPage />,
          },
          {
            path: 'categories',
            element: <AdminCategoriesPage />,
          },
          {
            path: 'orders',
            element: <AdminOrdersPage />,
          },
          {
            path: 'orders/:id',
            element: <AdminOrderDetailPage />,
          },
          {
            path: 'reviews',
            element: <AdminReviewsPage />,
          },
          {
            path: 'users',
            element: <AdminUsersPage />,
          },
          {
            path: 'deals',
            element: <AdminDealsPage />,
          },
          {
            path: 'deals/:id',
            element: <AdminDealDetailPage />,
          },
          {
            path: 'banners',
            element: <AdminBannersPage />,
          },
          {
            path: 'branding',
            element: <AdminBrandingPage />,
          },
          {
            path: 'knowledge-base',
            element: <AdminKnowledgeBasePage />,
          },
        ],
      },
    ],
  },

  // Storefront Public & Customer routes
  {
    path: '/',
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: 'products',
        element: <ProductListPage />,
      },
      {
        path: 'deals',
        element: <DealsPage />,
      },
      {
        path: 'assistant',
        element: <AIAssistantPage />,
      },
      {
        path: 'products/:slug',
        element: <ProductDetailPage />,
      },
      {
        path: 'cart',
        element: <CartPage />,
      },
      {
        path: 'oauth/callback',
        element: <OAuthCallbackPage />,
      },
      // Customer Support & Policies
      {
        path: 'privacy',
        element: <InfoPage initialTab="privacy" />,
      },
      {
        path: 'terms',
        element: <InfoPage initialTab="terms" />,
      },
      {
        path: 'shipping',
        element: <InfoPage initialTab="shipping" />,
      },
      {
        path: 'returns',
        element: <InfoPage initialTab="returns" />,
      },
      {
        path: 'faq',
        element: <InfoPage initialTab="faq" />,
      },
      {
        path: 'contact',
        element: <InfoPage initialTab="contact" />,
      },
      {
        path: 'support',
        element: <InfoPage initialTab="support" />,
      },
      // Guest-only routes
      {
        element: <GuestOnlyRoute />,
        children: [
          {
            path: 'login',
            element: <LoginPage />,
          },
          {
            path: 'register',
            element: <RegisterPage />,
          },
          {
            path: 'forgot-password',
            element: <ForgotPasswordPage />,
          },
          {
            path: 'reset-password',
            element: <ResetPasswordPage />,
          },
        ],
      },
      // Protected customer routes
      {
        element: <ProtectedRoute />,
        children: [
          {
            path: 'checkout',
            element: <CheckoutPage />,
          },
          {
            path: 'checkout/confirmation/:orderId',
            element: <OrderConfirmationPage />,
          },
          {
            path: 'account',
            element: <AccountPage />,
          },
          {
            path: 'orders',
            element: <OrderHistoryPage />,
          },
          {
            path: 'orders/:orderId',
            element: <OrderDetailPage />,
          },
          {
            path: 'payment/return',
            element: <PaymentReturnPage />,
          },
          {
            path: 'payment/success',
            element: <PaymentReturnPage />,
          },
          {
            path: 'payment/failed',
            element: <PaymentReturnPage />,
          },
          {
            path: 'payment/pending',
            element: <PaymentReturnPage />,
          },
          {
            path: 'payment/cancelled',
            element: <PaymentReturnPage />,
          },
        ],
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
]);
