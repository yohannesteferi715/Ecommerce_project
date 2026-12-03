import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  ShoppingCart,
  Star,
  Users,
  Flame,
  Image as ImageIcon,
  Palette,
  ExternalLink,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  GripVertical,
  BookOpen,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  selectCurrentUser,
  clearCredentials,
} from '@/store/slices/authSlice';
import { useLogoutMutation } from '@/services/authApi';
import { useGetAdminDashboardStatsQuery } from '@/services/adminApi';
import { useAdminTheme } from '@/hooks/useAdminTheme';
import { baseApi } from '@/services/baseApi';
import { EthiopianFlag } from '@/components/layout/Navbar';

const MIN_SIDEBAR_WIDTH = 180;
const MAX_SIDEBAR_WIDTH = 380;
const DEFAULT_SIDEBAR_WIDTH = 256;
const COLLAPSED_WIDTH = 76;

export const AdminLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('admin_sidebar_collapsed') === 'true';
  });
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = localStorage.getItem('admin_sidebar_width');
    return saved ? Math.min(Math.max(parseInt(saved, 10), MIN_SIDEBAR_WIDTH), MAX_SIDEBAR_WIDTH) : DEFAULT_SIDEBAR_WIDTH;
  });
  const [isDragging, setIsDragging] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const user = useAppSelector(selectCurrentUser);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme } = useAdminTheme();
  const [logout] = useLogoutMutation();

  // Load live aggregate stats for sidebar badges (pending orders, unapproved reviews)
  const { data: stats } = useGetAdminDashboardStatsQuery();

  // Save collapsed state to storage
  useEffect(() => {
    localStorage.setItem('admin_sidebar_collapsed', String(collapsed));
  }, [collapsed]);

  // Handle draggable slider bar on the sidebar edge
  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newWidth = e.clientX;
      if (newWidth < 120) {
        setCollapsed(true);
      } else {
        setCollapsed(false);
        const clampedWidth = Math.min(Math.max(newWidth, MIN_SIDEBAR_WIDTH), MAX_SIDEBAR_WIDTH);
        setSidebarWidth(clampedWidth);
        localStorage.setItem('admin_sidebar_width', String(clampedWidth));
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch {
      // Ignore
    } finally {
      dispatch(clearCredentials());
      dispatch(baseApi.util.resetApiState());
      navigate('/admin/login');
    }
  };

  const navItems = [
    {
      label: 'Overview',
      to: '/admin/dashboard',
      icon: LayoutDashboard,
    },
    {
      label: 'Products',
      to: '/admin/products',
      icon: Package,
    },
    {
      label: 'Categories',
      to: '/admin/categories',
      icon: FolderTree,
    },
    {
      label: 'Orders',
      to: '/admin/orders',
      icon: ShoppingCart,
      badge: stats?.ordersByStatus.pending ? stats.ordersByStatus.pending : undefined,
      badgeColor: 'bg-amber-500 text-white',
    },
    {
      label: 'Deal Sales',
      to: '/admin/deals',
      icon: Flame,
    },
    {
      label: 'Reviews',
      to: '/admin/reviews',
      icon: Star,
      badge: stats?.pendingReviewsCount ? stats.pendingReviewsCount : undefined,
      badgeColor: 'bg-purple-600 text-white',
    },
    {
      label: 'Users & Customers',
      to: '/admin/users',
      icon: Users,
    },
    {
      label: 'Hero Banners',
      to: '/admin/banners',
      icon: ImageIcon,
    },
    {
      label: 'Store Branding',
      to: '/admin/branding',
      icon: Palette,
    },
    {
      label: 'Knowledge Base',
      to: '/admin/knowledge-base',
      icon: BookOpen,
    },
  ];

  const currentSidebarWidth = collapsed ? COLLAPSED_WIDTH : sidebarWidth;
  const hideLabels = collapsed && !mobileOpen;

  return (
    <div
      className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200 overflow-x-hidden max-w-full"
      style={{
        ['--admin-sidebar-width' as any]: `${currentSidebarWidth}px`,
      }}
    >
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col w-[280px] max-w-[85vw] lg:w-[var(--admin-sidebar-width)] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 ${
          isDragging ? 'transition-none select-none' : 'transition-all duration-300 ease-in-out'
        } ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between gap-2 px-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <Link to="/admin/dashboard" className="flex items-center gap-2.5 min-w-0 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs shadow-brand-500/25">
              <span className="font-extrabold text-base tracking-tight">Yo</span>
            </div>
            {!hideLabels && (
              <div className="flex flex-col min-w-0">
                <span className="font-extrabold text-base tracking-tight leading-tight flex items-center gap-1.5 min-w-0">
                  <span className="truncate">YoShop</span>{' '}
                  <span className="text-xs font-semibold px-1.5 py-0.5 bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-400 rounded-md shrink-0">
                    Admin
                  </span>
                </span>
                <span className="text-[10px] text-slate-400 flex items-center gap-1 truncate">
                  <EthiopianFlag className="w-3.5 h-2.5 rounded-2xs inline-block shrink-0" /> Ethiopia Hub
                </span>
              </div>
            )}
          </Link>

          {/* Desktop collapse / move toggle button */}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            title={collapsed ? 'Expand sidebar (drag or click)' : 'Collapse sidebar (drag or click)'}
            aria-label="Toggle sidebar collapse"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          {/* Mobile close */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation drawer"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname.startsWith(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                title={hideLabels ? item.label : undefined}
                className={`group flex items-center ${hideLabels ? 'justify-center px-2' : 'gap-3 px-3'} py-2.5 rounded-xl font-medium text-sm transition-all duration-150 ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-xs shadow-brand-500/25 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
                }`}
              >
                <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400 dark:text-slate-500 group-hover:text-brand-600 dark:group-hover:text-brand-400'}`} />
                {!hideLabels && (
                  <span className="flex-1 truncate">{item.label}</span>
                )}
                {!hideLabels && item.badge !== undefined && item.badge > 0 && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${isActive ? 'bg-white text-brand-700' : item.badgeColor}`}>
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* Bottom Storefront & User Section */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
          {/* Quick link to live store */}
          <Link
            to="/"
            target="_blank"
            rel="noreferrer"
            className={`flex items-center ${hideLabels ? 'justify-center px-2' : 'gap-3 px-3'} py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-brand-600 transition-colors`}
            title="Open customer storefront"
          >
            <ExternalLink className="w-4 h-4 flex-shrink-0 text-slate-400" />
            {!hideLabels && <span className="truncate">View Live Store</span>}
          </Link>

          {/* User profile card */}
          <div className={`flex items-center ${hideLabels ? 'flex-col gap-2 py-2 px-1' : 'gap-2.5 p-2'} rounded-xl bg-slate-50 dark:bg-slate-800/60`}>
            <div className="w-8 h-8 rounded-lg bg-brand-100 dark:bg-brand-950 text-brand-700 dark:text-brand-300 font-bold flex items-center justify-center text-xs flex-shrink-0">
              {user?.full_name ? user.full_name[0].toUpperCase() : 'A'}
            </div>
            {!hideLabels && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {user?.full_name || 'Admin'}
                </p>
                <p className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-500 shrink-0" /> Staff
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors shrink-0"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* =========================================================================
            Draggable Resizer Bar (Movable Slider Bar)
            Allows dragging sidebar width or double clicking to toggle collapse.
            ========================================================================= */}
        <div
          onMouseDown={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDoubleClick={() => setCollapsed(!collapsed)}
          className="hidden lg:block absolute top-0 -right-2 w-4 h-full cursor-col-resize z-50 group select-none"
          title="Drag slider bar to resize sidebar • Double-click to collapse/expand"
        >
          {/* Subtle line indicator */}
          <div
            className={`w-1 h-full mx-auto transition-colors duration-150 ${
              isDragging
                ? 'bg-brand-500 w-1.5 shadow-sm'
                : 'bg-transparent group-hover:bg-brand-500/70'
            }`}
          />
          {/* Visual Grip Handle pill centered vertically */}
          <div
            className={`absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 w-4 h-8 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center shadow-xs transition-all ${
              isDragging
                ? 'opacity-100 bg-brand-50 border-brand-500 text-brand-600 scale-105'
                : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-brand-600'
            }`}
          >
            <GripVertical className="w-3 h-3" />
          </div>
        </div>
      </aside>

      {/* Main Layout Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 max-w-full pl-0 lg:pl-[var(--admin-sidebar-width)] ${
          isDragging ? 'transition-none' : 'transition-all duration-300 ease-in-out'
        }`}
      >
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {/* Movable Sidebar Toggle Button for BOTH Mobile and Desktop */}
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileOpen(!mobileOpen);
                } else {
                  setCollapsed(!collapsed);
                }
              }}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/40 shrink-0"
              title={collapsed ? 'Move / Expand Sidebar' : 'Move / Collapse Sidebar'}
              aria-label="Toggle navigation sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Breadcrumb title based on path */}
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm min-w-0 truncate">
              <span className="text-slate-400 font-medium truncate hidden sm:inline">YoShop Admin</span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-800 dark:text-slate-100 capitalize truncate">
                {location.pathname.split('/')[2] || 'Dashboard'}
              </span>
            </div>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* View storefront pill */}
            <Link
              to="/"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
            >
              <span>Live Store</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            {/* Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-slate-600" />}
            </button>

            {/* User Avatar */}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
              <div className="w-8 h-8 rounded-full bg-brand-600 text-white font-bold flex items-center justify-center text-xs shadow-xs shrink-0">
                {user?.full_name ? user.full_name[0].toUpperCase() : 'A'}
              </div>
              <span className="hidden md:inline text-xs font-semibold text-slate-700 dark:text-slate-300">
                {user?.full_name?.split(' ')[0] || 'Admin'}
              </span>
            </div>
          </div>
        </header>

        {/* Content Viewport with strict horizontal containment */}
        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto min-w-0 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
