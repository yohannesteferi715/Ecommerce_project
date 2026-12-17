import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  ShoppingCart,
  User as UserIcon,
  Menu,
  X,
  Package,
  LogOut,
  ChevronDown,
  Sun,
  Moon,
  Sparkles,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  clearCredentials,
  selectCurrentUser,
  selectIsAuthenticated,
} from '@/store/slices/authSlice';
import { useLogoutMutation } from '@/services/authApi';
import { useGetCartQuery } from '@/services/cartApi';
import { useGetStoreBrandingQuery } from '@/services/catalogApi';
import { baseApi } from '@/services/baseApi';
import { useTheme } from '@/context/ThemeContext';

/**
 * Official Federal Democratic Republic of Ethiopia Flag Component
 * Proper horizontal tricolor: Green (top), Yellow (middle), Red (bottom)
 * with the central national emblem (blue disc + radiating yellow star).
 */
export const EthiopianFlag: React.FC<{ className?: string }> = ({
  className = 'w-5 h-3.5',
}) => (
  <svg
    viewBox="0 0 60 40"
    className={className}
    aria-hidden="true"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Horizontal green stripe (top) */}
    <rect width="60" height="13.333" fill="#078930" />
    {/* Horizontal yellow stripe (middle) */}
    <rect y="13.333" width="60" height="13.334" fill="#FCDD09" />
    {/* Horizontal red stripe (bottom) */}
    <rect y="26.667" width="60" height="13.333" fill="#DA121A" />
    {/* Central blue disc */}
    <circle cx="30" cy="20" r="8.2" fill="#0F47AF" />
    {/* Radiating golden rays */}
    <g stroke="#FCDD09" strokeWidth="0.9" strokeLinecap="round">
      <line x1="31.29" y1="18.22" x2="34.47" y2="13.85" />
      <line x1="32.09" y1="20.68" x2="37.23" y2="22.35" />
      <line x1="30.00" y1="22.20" x2="30.00" y2="27.60" />
      <line x1="27.91" y1="20.68" x2="22.77" y2="22.35" />
      <line x1="28.71" y1="18.22" x2="25.53" y2="13.85" />
    </g>
    {/* 5-pointed golden star */}
    <polygon
      points="30.00,14.40 31.41,18.06 35.33,18.27 32.28,20.74 33.29,24.53 30.00,22.40 26.71,24.53 27.72,20.74 24.67,18.27 28.59,18.06"
      fill="#FCDD09"
    />
  </svg>
);

export const Navbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [logoLoadError, setLogoLoadError] = useState(false);
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { theme, toggleTheme } = useTheme();

  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const user = useAppSelector(selectCurrentUser);
  const [logoutUser, { isLoading: isLoggingOut }] = useLogoutMutation();

  // Dynamic store branding from backend with Cloudinary fallback
  const { data: branding } = useGetStoreBrandingQuery();
  const logoUrl =
    branding?.logo_url ||
    'https://res.cloudinary.com/dheg0kjs0/image/upload/c_fit,h_80,q_auto,f_auto/v1793347785/YoShop_Purple_Shopping_Logo.png';

  // Connect live cart count from server
  const { data: cart } = useGetCartQuery(undefined, {
    skip: !isAuthenticated,
  });

  const cartItemCount = cart?.total_units || 0;

  const handleLogout = async () => {
    try {
      await logoutUser().unwrap();
    } catch {
      // Clear local session even if network drops
    } finally {
      dispatch(clearCredentials());
      dispatch(baseApi.util.resetApiState());
      setUserDropdownOpen(false);
      setMobileMenuOpen(false);
      navigate('/login');
    }
  };

  const navLinkClasses = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-2 text-[14.5px] xl:text-[15px] rounded-xl transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-brand-500/40 ${
      isActive
        ? 'text-brand-600 dark:text-brand-400 bg-brand-50/80 dark:bg-brand-950/60 font-semibold'
        : 'text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium'
    }`;

  const handleNavClick = () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  };

  const handleMobileNavClick = () => {
    setMobileMenuOpen(false);
    handleNavClick();
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-2xs transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Height between 68px and 80px (72px desktop) */}
        <div className="flex items-center justify-between gap-2 h-[70px] sm:h-[74px]">
          {/* Left: Brand Logo & Navigation */}
          <div className="flex items-center gap-4 lg:gap-6 min-w-0">
            {/* Logo */}
            <Link
              to="/"
              onClick={handleNavClick}
              className="flex items-center gap-2 sm:gap-3 transition-opacity hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-brand-500 rounded-lg py-1 min-w-0 shrink-0"
              aria-label="YoShop Home"
            >
              {!logoLoadError ? (
                <img
                  src={logoUrl}
                  alt="YoShop"
                  onError={() => setLogoLoadError(true)}
                  className="h-7 sm:h-9 w-auto max-w-[115px] sm:max-w-[160px] object-contain"
                  loading="eager"
                />
              ) : (
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center shadow-xs">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <span className="font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
                    Yo<span className="text-brand-600 dark:text-brand-400">Shop</span>
                  </span>
                </div>
              )}

              {/* Proper Ethiopian Country Indicator (Official Flag + ET) */}
              <div
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-50 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 shadow-2xs hover:bg-slate-100/80 dark:hover:bg-slate-700/80 transition-colors select-none"
                title="Ethiopia (ET)"
                aria-label="Ethiopia, ET"
              >
                <EthiopianFlag className="w-5 h-3.5 rounded-xs overflow-hidden shadow-2xs flex-shrink-0" />
                <span className="font-bold text-slate-800 dark:text-slate-200 tracking-wide text-[11px]">ET</span>
              </div>
            </Link>

            {/* Desktop Navigation Links (shown at lg >= 1024px so 768px tablet uses clean drawer without horizontal overflow) */}
            <nav className="hidden lg:flex items-center gap-1 xl:gap-2" aria-label="Main Navigation">
              <NavLink to="/" className={navLinkClasses} onClick={handleNavClick}>
                Home
              </NavLink>
              <NavLink to="/products" className={navLinkClasses} onClick={handleNavClick}>
                Products
              </NavLink>
              <NavLink to="/deals" className={navLinkClasses} onClick={handleNavClick}>
                <span className="flex items-center gap-1.5">
                  <span>Deals</span>
                  <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-800/80 leading-none">
                    Sale
                  </span>
                </span>
              </NavLink>
              <NavLink to="/assistant" className={navLinkClasses} onClick={handleNavClick}>
                <Sparkles className="w-4 h-4 text-brand-500 shrink-0" />
                <span>AI Assistant</span>
              </NavLink>
            </nav>
          </div>

          {/* Right Action Icons & Auth Actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 sm:p-2.5 text-slate-700 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5 text-amber-400 transition-transform duration-300 hover:rotate-45" />
              ) : (
                <Moon className="w-5 h-5 text-slate-700 transition-transform duration-300 hover:-rotate-12" />
              )}
            </button>

            {/* Orders & Tracking Button */}
            <Link
              to={isAuthenticated ? '/orders' : '/login?redirect=/orders'}
              className="relative flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 text-slate-700 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-slate-50 dark:hover:bg-slate-800 active:bg-slate-100 dark:active:bg-slate-700 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500"
              title="Track and manage your orders"
              aria-label="My Orders"
            >
              <Package className="w-5 h-5 text-slate-700 dark:text-slate-300 flex-shrink-0" />
              <span className="hidden xl:inline text-[13px] font-semibold">Orders</span>
            </Link>

            {/* Shopping Cart Button */}
            <button
              type="button"
              onClick={() => navigate('/cart')}
              className="relative p-2 sm:p-2.5 text-slate-700 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-slate-50 dark:hover:bg-slate-800 active:bg-slate-100 dark:active:bg-slate-700 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2"
              aria-label={`Shopping Cart with ${cartItemCount} items`}
            >
              <ShoppingCart className="w-5 h-5 text-slate-700 dark:text-slate-300" />
              {cartItemCount > 0 && (
                <span
                  data-testid="cart-badge-count"
                  className="absolute -top-1 -right-1 bg-brand-600 text-white text-[11px] font-bold min-w-5 h-5 px-1 rounded-full flex items-center justify-center shadow-xs"
                >
                  {cartItemCount > 99 ? '99+' : cartItemCount}
                </span>
              )}
            </button>

            {/* User Account / Auth Actions */}
            {isAuthenticated && user ? (
              <div className="relative hidden lg:block">
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2 text-[14.5px] font-medium text-slate-700 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 px-3 py-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500"
                  aria-expanded={userDropdownOpen}
                >
                  <div className="w-7 h-7 rounded-full bg-brand-100 dark:bg-brand-900/80 text-brand-700 dark:text-brand-300 flex items-center justify-center text-xs font-bold shrink-0">
                    {user.full_name ? user.full_name[0].toUpperCase() : 'U'}
                  </div>
                  <span className="max-w-[110px] truncate text-slate-800 dark:text-slate-200 font-medium">
                    {user.full_name || user.email}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                {userDropdownOpen && (
                  <div
                    className="absolute right-0 mt-2 w-52 bg-white dark:bg-slate-900 rounded-xl shadow-lg border border-slate-100 dark:border-slate-800 py-1.5 z-50 animate-fadeIn"
                    onMouseLeave={() => setUserDropdownOpen(false)}
                  >
                    <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                      <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Signed in as</p>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {user.email}
                      </p>
                    </div>
                    <Link
                      to="/orders"
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-brand-600 dark:hover:text-brand-400 font-medium transition-colors"
                    >
                      <Package className="w-4 h-4 text-slate-400" />
                      <span>My Orders</span>
                    </Link>
                    <Link
                      to="/account"
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-brand-600 dark:hover:text-brand-400 font-medium transition-colors"
                    >
                      <UserIcon className="w-4 h-4 text-slate-400" />
                      <span>Account Profile</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      disabled={isLoggingOut}
                      className="w-full text-left flex items-center gap-2.5 px-4 py-2 text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border-t border-slate-100 dark:border-slate-800 transition-colors font-medium"
                    >
                      <LogOut className="w-4 h-4 text-rose-500" />
                      <span>{isLoggingOut ? 'Logging out...' : 'Log Out'}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden lg:flex items-center gap-1.5 xl:gap-2">
                <Link
                  to="/login"
                  className="text-[14.5px] xl:text-[15px] font-medium whitespace-nowrap text-slate-700 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                >
                  Log In
                </Link>
                {/* Prominent Primary Action using Purple Brand Color */}
                <Link
                  to="/register"
                  className="text-[14.5px] xl:text-[15px] font-semibold whitespace-nowrap bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white px-4 xl:px-5 py-2 rounded-xl transition-all shadow-xs hover:shadow focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2"
                >
                  Register
                </Link>
              </div>
            )}

            {/* Mobile Quick Profile Link */}
            {isAuthenticated && user && (
              <Link
                to="/account"
                onClick={handleNavClick}
                className="lg:hidden flex items-center justify-center p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500"
                title="Account Profile"
                aria-label="Account Profile"
              >
                <span className="w-7 h-7 rounded-full bg-brand-100 dark:bg-brand-900/80 text-brand-700 dark:text-brand-300 flex items-center justify-center text-xs font-bold">
                  {user.full_name ? user.full_name[0].toUpperCase() : 'U'}
                </span>
              </Link>
            )}

            {/* Mobile & Tablet Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 sm:p-2.5 rounded-xl text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden py-4 border-t border-slate-100 dark:border-slate-800 space-y-2 max-h-[calc(100vh-70px)] overflow-y-auto">
            {/* Signed-in Profile Card at Top of Mobile Drawer */}
            {isAuthenticated && user && (
              <Link
                to="/account"
                onClick={handleMobileNavClick}
                className="flex items-center justify-between gap-3 px-3 py-2.5 bg-slate-50 dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl mb-1 border border-slate-200/70 dark:border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-full bg-brand-600 text-white flex items-center justify-center text-sm font-bold shrink-0">
                    {user.full_name ? user.full_name[0].toUpperCase() : 'U'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {user.full_name || 'Customer Account'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {user.email}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-brand-600 dark:text-brand-400 shrink-0">
                  Profile &rarr;
                </span>
              </Link>
            )}

            {/* Mobile Locale & Theme Row */}
            <div className="grid grid-cols-2 gap-2 mb-2">
              <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-2">
                  <EthiopianFlag className="w-5 h-3.5 rounded-xs overflow-hidden shadow-2xs flex-shrink-0" />
                  <span>Ethiopia</span>
                </span>
                <span className="font-bold text-slate-800 dark:text-slate-200">ET</span>
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
              >
                <span className="flex items-center gap-2">
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-slate-700" />
                  )}
                  <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                </span>
              </button>
            </div>

            <Link
              to="/"
              onClick={handleMobileNavClick}
              className="block px-3 py-2.5 rounded-xl text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-brand-600 dark:hover:text-brand-400"
            >
              Home
            </Link>
            <Link
              to="/products"
              onClick={handleMobileNavClick}
              className="block px-3 py-2.5 rounded-xl text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-brand-600 dark:hover:text-brand-400"
            >
              Products
            </Link>
            <Link
              to="/deals"
              onClick={handleMobileNavClick}
              className="flex items-center justify-between px-3 py-2.5 rounded-xl text-base font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              <span>Special Deals</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300">
                Sale
              </span>
            </Link>
            <Link
              to="/assistant"
              onClick={handleMobileNavClick}
              className="flex items-center justify-between px-3 py-2.5 rounded-xl text-base font-medium text-brand-700 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-950/40"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                <span>AI Assistant</span>
              </span>
              <span className="text-xs font-semibold">Ask AI</span>
            </Link>
            <Link
              to="/cart"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between px-3 py-2.5 rounded-xl text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <span>Shopping Cart</span>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border border-brand-200 dark:border-brand-800">
                {cartItemCount}
              </span>
            </Link>

            <Link
              to={isAuthenticated ? '/orders' : '/login?redirect=/orders'}
              onClick={handleMobileNavClick}
              className="flex items-center justify-between px-3 py-2.5 rounded-xl text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <span className="flex items-center gap-2">
                <Package className="w-5 h-5 text-slate-500" />
                <span>My Orders & Tracking</span>
              </span>
              <span className="text-xs text-slate-400 font-semibold">&rarr;</span>
            </Link>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              {isAuthenticated && user ? (
                <div className="space-y-1">
                  <Link
                    to="/account"
                    onClick={handleMobileNavClick}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <UserIcon className="w-4 h-4 text-slate-400" />
                    <span>Account Profile</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <LogOut className="w-4 h-4 text-rose-500" />
                    <span>{isLoggingOut ? 'Logging out...' : 'Log Out'}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-center py-2.5 px-3 text-sm font-semibold border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    Log In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-center py-2.5 px-3 text-sm font-semibold bg-brand-600 text-white rounded-xl hover:bg-brand-700 transition-colors shadow-xs"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
