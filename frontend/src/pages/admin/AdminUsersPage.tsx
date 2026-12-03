import React, { useState, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Search,
  ShieldCheck,
  Shield,
  User,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  AlertCircle,
  Mail,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  ShoppingBag,
  Eye,
  X,
  ExternalLink,
  Lock,
  Ban,
  Check,
  ArrowUpDown,
} from 'lucide-react';
import {
  useGetAdminUsersQuery,
  useCreateStaffMemberMutation,
  useUpdateUserRoleMutation,
  useGetCustomerActivityQuery,
} from '@/services/adminApi';
import type { AdminUser } from '@/types/admin';
import { formatCurrency } from '@/utils/currency';

const ITEMS_PER_PAGE = 15;

export const AdminUsersPage: React.FC = () => {
  const [sortBy, setSortBy] = useState<'activity' | '-total_spent' | '-total_orders' | '-last_login' | '-id' | 'full_name'>('activity');
  const { data: users = [], isLoading, error, refetch } = useGetAdminUsersQuery({ ordering: sortBy });
  const [createStaffMember, { isLoading: isCreatingStaff }] = useCreateStaffMemberMutation();
  const [updateUserRole, { isLoading: isUpdatingRole }] = useUpdateUserRoleMutation();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'staff' | 'customer'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [activityFilter, setActivityFilter] = useState<'all' | 'active_customers' | 'with_orders' | 'no_activity'>('all');
  const [currentPage, setCurrentPage] = useState(1);

  // Table horizontal slide scroll reference and handlers
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const handleSlideTable = (direction: 'left' | 'right') => {
    if (tableScrollRef.current) {
      const amount = direction === 'left' ? -260 : 260;
      tableScrollRef.current.scrollBy({ left: amount, behavior: 'smooth' });
    }
  };

  // Modals state
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [selectedCustomerForActivity, setSelectedCustomerForActivity] = useState<number | null>(null);

  // Add staff form state
  const [staffForm, setStaffForm] = useState({
    fullName: '',
    email: '',
    password: '',
    isSuperuser: false,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Customer activity query for selected user
  const {
    data: customerActivity,
    isLoading: isLoadingActivity,
    error: activityError,
    refetch: refetchActivity,
  } = useGetCustomerActivityQuery(selectedCustomerForActivity!, {
    skip: selectedCustomerForActivity === null,
  });

  // Counters
  const counters = useMemo(() => {
    let staffCount = 0;
    let activeCount = 0;
    let totalCustomerOrders = 0;
    let totalCancelledOrders = 0;
    let totalPaidSpent = 0;

    users.forEach((u) => {
      if (u.is_staff || u.is_superuser) staffCount++;
      if (u.is_active) activeCount++;
      if (u.activity) {
        totalCustomerOrders += u.activity.total_orders || 0;
        totalCancelledOrders += u.activity.cancelled_orders || 0;
        totalPaidSpent += parseFloat(String(u.activity.total_spent) || '0') || 0;
      }
    });

    return {
      total: users.length,
      staff: staffCount,
      active: activeCount,
      totalOrders: totalCustomerOrders,
      totalCancelled: totalCancelledOrders,
      totalPaidSpent,
    };
  }, [users]);

  // Filtered users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesSearch =
        u.email.toLowerCase().includes(search.toLowerCase()) ||
        (u.full_name && u.full_name.toLowerCase().includes(search.toLowerCase()));

      const matchesRole =
        roleFilter === 'all'
          ? true
          : roleFilter === 'staff'
          ? u.is_staff || u.is_superuser
          : !u.is_staff && !u.is_superuser;

      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'active'
          ? u.is_active
          : !u.is_active;

      const act = u.activity;
      const totalOrders = act?.total_orders || 0;
      const reviewsCount = act?.reviews_count || 0;
      const cartCount = act?.active_cart_items || 0;
      const hasAnyActivity = totalOrders > 0 || reviewsCount > 0 || cartCount > 0;

      const matchesActivity =
        activityFilter === 'all'
          ? true
          : activityFilter === 'with_orders'
          ? totalOrders > 0
          : activityFilter === 'active_customers'
          ? hasAnyActivity
          : !hasAnyActivity;

      return matchesSearch && matchesRole && matchesStatus && matchesActivity;
    });
  }, [users, search, roleFilter, statusFilter, activityFilter]);

  // Pagination
  const totalPages = Math.ceil(filteredUsers.length / ITEMS_PER_PAGE) || 1;
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredUsers.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredUsers, currentPage]);

  // Handle staff creation
  const handleAddStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!staffForm.fullName.trim() || !staffForm.email.trim() || !staffForm.password) {
      setFormError('Please fill in all required fields.');
      return;
    }

    if (staffForm.password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }

    try {
      await createStaffMember({
        email: staffForm.email.trim(),
        full_name: staffForm.fullName.trim(),
        password: staffForm.password,
        is_staff: true,
        is_superuser: staffForm.isSuperuser,
      }).unwrap();

      setFormSuccess(`Staff member ${staffForm.fullName} created successfully!`);
      setStaffForm({ fullName: '', email: '', password: '', isSuperuser: false });
      setTimeout(() => {
        setShowAddStaffModal(false);
        setFormSuccess(null);
      }, 1200);
      refetch();
    } catch (err: any) {
      const apiErr = err?.data;
      if (typeof apiErr === 'object' && apiErr !== null) {
        const firstErrorKey = Object.keys(apiErr)[0];
        setFormError(
          Array.isArray(apiErr[firstErrorKey])
            ? apiErr[firstErrorKey].join(' ')
            : String(apiErr[firstErrorKey] || 'Failed to create staff member.')
        );
      } else {
        setFormError('Failed to create staff member. Please check details and try again.');
      }
    }
  };

  // Toggle user active status
  const handleToggleActive = async (targetUser: AdminUser) => {
    try {
      await updateUserRole({
        userId: targetUser.id,
        is_active: !targetUser.is_active,
      }).unwrap();
      refetch();
      if (selectedCustomerForActivity === targetUser.id) {
        refetchActivity();
      }
    } catch (err: any) {
      alert(err?.data?.detail || 'Failed to update user status.');
    }
  };

  // Toggle user staff status
  const handleToggleStaff = async (targetUser: AdminUser) => {
    const action = targetUser.is_staff ? 'revoke staff access from' : 'grant staff privileges to';
    if (!window.confirm(`Are you sure you want to ${action} ${targetUser.email}?`)) {
      return;
    }

    try {
      await updateUserRole({
        userId: targetUser.id,
        is_staff: !targetUser.is_staff,
      }).unwrap();
      refetch();
      if (selectedCustomerForActivity === targetUser.id) {
        refetchActivity();
      }
    } catch (err: any) {
      alert(err?.data?.detail || 'Failed to update user permissions.');
    }
  };

  return (
    <div className="space-y-6 max-w-full min-w-0 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
              Users & Customers
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300 shrink-0">
              {counters.total} registered
            </span>
          </div>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Manage administrative staff accounts and monitor customer purchase and cancellation activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => refetch()}
            className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
            title="Refresh users"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              setFormError(null);
              setFormSuccess(null);
              setShowAddStaffModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Staff Member</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
              Total Accounts
            </div>
            <div className="text-xl font-bold text-neutral-900 dark:text-neutral-100">
              {counters.total}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
              Staff & Admins
            </div>
            <div className="text-xl font-bold text-neutral-900 dark:text-neutral-100">
              {counters.staff}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
              Orders & Paid Spend
            </div>
            <div className="text-lg font-bold text-neutral-900 dark:text-neutral-100 truncate">
              {counters.totalOrders} orders
            </div>
            <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 truncate">
              {formatCurrency(counters.totalPaidSpent, 'ETB')}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <XCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
              Cancelled Orders
            </div>
            <div className="text-xl font-bold text-neutral-900 dark:text-neutral-100">
              {counters.totalCancelled}
            </div>
          </div>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by name, email..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className="w-full lg:w-auto min-w-0 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="all">All Roles</option>
            <option value="staff">Staff & Admins</option>
            <option value="customer">Customers</option>
          </select>

          <select
            value={activityFilter}
            onChange={(e) => {
              setActivityFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className="w-full lg:w-auto min-w-0 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="all">All Activity</option>
            <option value="active_customers">Has Activity</option>
            <option value="with_orders">Has Orders</option>
            <option value="no_activity">No Activity</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className="w-full lg:w-auto min-w-0 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          <div className="flex items-center gap-1.5 w-full lg:w-auto min-w-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-neutral-400 hidden sm:block shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as any);
                setCurrentPage(1);
              }}
              aria-label="Sort accounts"
              className="w-full lg:w-auto min-w-0 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="activity">Sort: Spend & Activity</option>
              <option value="-total_spent">Sort: Highest Spent</option>
              <option value="-total_orders">Sort: Most Orders</option>
              <option value="-last_login">Sort: Recent Login</option>
              <option value="-id">Sort: Newest Accounts</option>
              <option value="full_name">Sort: Name (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Users & Customer Activity Table */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm overflow-hidden max-w-full min-w-0">
        {/* Table Top Controls & Movable Slider Bar */}
        <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 bg-neutral-50/60 dark:bg-neutral-800/25">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
              Registered Accounts
            </span>
            <span className="text-xs text-neutral-500 font-medium">
              ({filteredUsers.length} total)
            </span>
          </div>

          {/* Movable Horizontal Slider Bar Controls for Table */}
          <div className="hidden md:flex items-center gap-1.5 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg p-1 shadow-2xs shrink-0">
            <button
              type="button"
              onClick={() => handleSlideTable('left')}
              className="p-1 rounded text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition"
              title="Slide table left"
              aria-label="Slide table left"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 px-1 select-none">
              Slide Table
            </span>
            <button
              type="button"
              onClick={() => handleSlideTable('right')}
              className="p-1 rounded text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition"
              title="Slide table right"
              aria-label="Slide table right"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="p-12 text-center">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-brand-500 mb-2" />
            <p className="text-sm text-neutral-500 dark:text-neutral-400">Loading user accounts...</p>
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-600 dark:text-red-400">
            <AlertCircle className="w-8 h-8 mx-auto mb-2" />
            <p className="text-sm font-medium">Failed to load users from the server.</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-3" />
            <h3 className="text-base font-semibold text-neutral-800 dark:text-neutral-200">
              No users found
            </h3>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm mx-auto">
              Try adjusting your search criteria or role filters.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile View: Touch-friendly Card List */}
            <div className="block md:hidden divide-y divide-neutral-200 dark:divide-neutral-800">
              {paginatedUsers.map((user) => {
                const lastLoginFormatted = user.last_login
                  ? new Date(user.last_login).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : 'Never';

                const activity = user.activity || {
                  total_orders: 0,
                  completed_orders: 0,
                  cancelled_orders: 0,
                  pending_orders: 0,
                  confirmed_orders: 0,
                  paid_orders: 0,
                  total_spent: '0.00',
                  pending_amount: '0.00',
                  currency: 'ETB',
                  last_order_at: null,
                  reviews_count: 0,
                  active_cart_items: 0,
                };

                const totalSpentNum = parseFloat(String(activity.total_spent) || '0') || 0;
                const pendingAmountNum = parseFloat(String(activity.pending_amount || '0')) || 0;

                return (
                  <div key={user.id} className="p-4 space-y-3 hover:bg-neutral-50/50 dark:hover:bg-neutral-800/30 transition">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-brand-100 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 flex items-center justify-center font-bold text-xs uppercase shrink-0">
                          {user.full_name ? user.full_name.charAt(0) : user.email.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm truncate">
                            {user.full_name || 'No Name Provided'}
                          </div>
                          <div className="text-[11px] text-neutral-500 font-mono truncate">
                            {user.email}
                          </div>
                        </div>
                      </div>

                      {user.is_superuser ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 shrink-0">
                          Superadmin
                        </span>
                      ) : user.is_staff ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 shrink-0">
                          Staff
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 shrink-0">
                          Customer
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs bg-neutral-50 dark:bg-neutral-800/50 rounded-lg px-3 py-2">
                      <div>
                        <div className="text-[10px] uppercase text-neutral-400 font-semibold">Total Spent</div>
                        <div className="font-bold text-neutral-900 dark:text-neutral-100 mt-0.5">
                          {formatCurrency(totalSpentNum, activity.currency)}
                        </div>
                        {pendingAmountNum > 0 && (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400">
                            +{formatCurrency(pendingAmountNum, activity.currency)} unpaid
                          </div>
                        )}
                      </div>

                      <div className="text-right">
                        {user.is_active ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                            <XCircle className="w-3 h-3" />
                            Inactive
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800/70 text-xs">
                      <span className="text-neutral-500 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-neutral-400" /> {lastLoginFormatted}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedCustomerForActivity(user.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs font-medium"
                        >
                          <Eye className="w-3.5 h-3.5 text-brand-600" />
                          <span>Activity</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStaff(user)}
                          disabled={isUpdatingRole}
                          className="p-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300"
                          title={user.is_staff ? 'Revoke Staff Access' : 'Make Staff Member'}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(user)}
                          disabled={isUpdatingRole}
                          className="p-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300"
                          title={user.is_active ? 'Deactivate User' : 'Activate User'}
                        >
                          {user.is_active ? <Ban className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop & Tablet Table */}
            <div
              ref={tableScrollRef}
              className="hidden md:block w-full max-w-full overflow-x-auto custom-scrollbar"
            >
              <table className="w-full text-left text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 min-w-[680px]">
                <thead className="bg-neutral-50 dark:bg-neutral-800/50 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider border-b border-neutral-200 dark:border-neutral-800">
                  <tr>
                    <th className="px-3.5 sm:px-4 py-3">User Details</th>
                    <th className="px-3 sm:px-4 py-3 text-center">Role</th>
                    <th className="px-3 sm:px-4 py-3 text-right">Total Spent</th>
                    <th className="px-3 sm:px-4 py-3 text-center">Status</th>
                    <th className="px-3 sm:px-4 py-3">Last Login</th>
                    <th className="px-3 sm:px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {paginatedUsers.map((user) => {
                    const lastLoginFormatted = user.last_login
                      ? new Date(user.last_login).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Never';

                    const activity = user.activity || {
                      total_orders: 0,
                      completed_orders: 0,
                      cancelled_orders: 0,
                      pending_orders: 0,
                      confirmed_orders: 0,
                      paid_orders: 0,
                      total_spent: '0.00',
                      pending_amount: '0.00',
                      currency: 'ETB',
                      last_order_at: null,
                      reviews_count: 0,
                      active_cart_items: 0,
                    };

                    const totalSpentNum = parseFloat(String(activity.total_spent) || '0') || 0;
                    const pendingAmountNum = parseFloat(String(activity.pending_amount || '0')) || 0;

                    return (
                      <tr
                        key={user.id}
                        className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40 transition"
                      >
                        {/* User Column */}
                        <td className="px-3.5 sm:px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-brand-100 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 flex items-center justify-center font-bold text-xs uppercase shrink-0">
                              {user.full_name ? user.full_name.charAt(0) : user.email.charAt(0)}
                            </div>
                            <div className="min-w-0 max-w-[180px] sm:max-w-[220px]">
                              <div className="font-semibold text-neutral-900 dark:text-neutral-100 truncate text-xs sm:text-sm" title={user.full_name || undefined}>
                                {user.full_name || 'No Name Provided'}
                              </div>
                              <div className="flex items-center gap-1 text-[11px] text-neutral-500 font-mono truncate" title={user.email}>
                                <Mail className="w-3 h-3 text-neutral-400 shrink-0" />
                                <span className="truncate">{user.email}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Role Column */}
                        <td className="px-3 sm:px-4 py-3 text-center whitespace-nowrap">
                          {user.is_superuser ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300">
                              <Shield className="w-3 h-3 fill-purple-600" />
                              Superadmin
                            </span>
                          ) : user.is_staff ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                              <ShieldCheck className="w-3 h-3" />
                              Staff Admin
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                              <User className="w-3 h-3" />
                              Customer
                            </span>
                          )}
                        </td>

                        {/* Total Spent */}
                        <td className="px-3 sm:px-4 py-3 text-right whitespace-nowrap">
                          <div className="font-semibold text-neutral-900 dark:text-neutral-100 text-xs sm:text-sm">
                            {formatCurrency(totalSpentNum, activity.currency, { fallback: 'ETB 0.00' })}
                          </div>
                          {pendingAmountNum > 0 && (
                            <div className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                              +{formatCurrency(pendingAmountNum, activity.currency)} unpaid
                            </div>
                          )}
                        </td>

                        {/* Status Column */}
                        <td className="px-3 sm:px-4 py-3 text-center whitespace-nowrap">
                          {user.is_active ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                              <CheckCircle2 className="w-3 h-3" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                              <XCircle className="w-3 h-3" />
                              Inactive
                            </span>
                          )}
                        </td>

                        {/* Last Login */}
                        <td className="px-3 sm:px-4 py-3 text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                            <span>{lastLoginFormatted}</span>
                          </div>
                        </td>

                        {/* Actions */}
                        <td className="px-3 sm:px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedCustomerForActivity(user.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-xs font-medium transition shadow-2xs"
                              title="View Customer Overview & Order Breakdown"
                            >
                              <Eye className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                              <span>Activity</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleStaff(user)}
                              disabled={isUpdatingRole}
                              className={`p-1.5 rounded-lg border text-xs transition ${
                                user.is_staff
                                  ? 'border-amber-200 text-amber-700 bg-amber-50 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400'
                                  : 'border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800'
                              }`}
                              title={user.is_staff ? 'Revoke Staff Access' : 'Make Staff Member'}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleActive(user)}
                              disabled={isUpdatingRole}
                              className={`p-1.5 rounded-lg border text-xs transition ${
                                user.is_active
                                  ? 'border-neutral-200 text-neutral-500 hover:text-red-600 hover:bg-red-50 dark:border-neutral-700 dark:hover:bg-red-950/40'
                                  : 'border-emerald-200 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                              }`}
                              title={user.is_active ? 'Deactivate User' : 'Activate User'}
                            >
                              {user.is_active ? (
                                <Ban className="w-3.5 h-3.5" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination */}
        {filteredUsers.length > ITEMS_PER_PAGE && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/20 text-xs">
            <span className="text-neutral-500 dark:text-neutral-400">
              Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{' '}
              {Math.min(currentPage * ITEMS_PER_PAGE, filteredUsers.length)} of{' '}
              {filteredUsers.length} users
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 disabled:opacity-40 hover:bg-white dark:hover:bg-neutral-800 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-medium text-neutral-700 dark:text-neutral-300 px-2">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 disabled:opacity-40 hover:bg-white dark:hover:bg-neutral-800 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          Add Staff Member Modal
          ========================================================================= */}
      {showAddStaffModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 shadow-2xl relative">
            <button
              onClick={() => setShowAddStaffModal(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4 pr-8">
              <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400 flex items-center justify-center shrink-0">
                <UserPlus className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                  Add Staff Member
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Create a new authorized administrator account.
                </p>
              </div>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/40 dark:text-red-400 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formSuccess}</span>
              </div>
            )}

            <form onSubmit={handleAddStaffSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={staffForm.fullName}
                  onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                  placeholder="e.g. Abebe Bikila"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                  placeholder="staff@yoshop.et"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1">
                  Initial Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={staffForm.password}
                    onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                    placeholder="At least 8 characters"
                    className="w-full pl-9 pr-4 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={staffForm.isSuperuser}
                    onChange={(e) =>
                      setStaffForm({ ...staffForm, isSuperuser: e.target.checked })
                    }
                    className="w-4 h-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
                  />
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Grant Superuser Privileges (Full system access)
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setShowAddStaffModal(false)}
                  className="px-4 py-2 text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingStaff}
                  className="px-4 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50 rounded-lg shadow-sm transition"
                >
                  {isCreatingStaff ? 'Creating...' : 'Create Staff Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          Customer Activity Overview Drawer / Modal
          ========================================================================= */}
      {selectedCustomerForActivity !== null && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl relative max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-12 h-12 rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400 flex items-center justify-center font-bold text-lg uppercase shrink-0">
                  {customerActivity?.user?.full_name
                    ? customerActivity.user.full_name.charAt(0)
                    : customerActivity?.user?.email.charAt(0) || 'U'}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 flex flex-wrap items-center gap-2">
                    <span className="break-words">{customerActivity?.user?.full_name || 'Customer Overview'}</span>
                    {customerActivity?.user?.is_staff && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 shrink-0">
                        Staff
                      </span>
                    )}
                  </h3>
                  <div className="text-xs text-neutral-500 font-mono mt-0.5 break-all">
                    {customerActivity?.user?.email} • ID #{customerActivity?.user?.id}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSelectedCustomerForActivity(null)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto flex-1 py-4 space-y-6">
              {isLoadingActivity ? (
                <div className="py-16 text-center">
                  <RefreshCw className="w-8 h-8 animate-spin mx-auto text-brand-500 mb-2" />
                  <p className="text-sm text-neutral-500">Loading customer activity history...</p>
                </div>
              ) : activityError ? (
                <div className="py-8 text-center text-red-600">
                  <AlertCircle className="w-8 h-8 mx-auto mb-2" />
                  <p className="text-sm font-medium">Failed to load customer order details.</p>
                </div>
              ) : customerActivity ? (
                <>
                  {/* Activity Summary Cards */}
                  <div>
                    <h4 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-2.5">
                      Purchase & Order Summary
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200/80 dark:border-neutral-700/80 rounded-xl p-3 text-center">
                        <div className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                          Total Orders
                        </div>
                        <div className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">
                          {customerActivity.stats.total_orders}
                        </div>
                      </div>

                      <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-xl p-3 text-center">
                        <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                          Completed
                        </div>
                        <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                          {customerActivity.stats.completed_orders}
                        </div>
                      </div>

                      <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 rounded-xl p-3 text-center">
                        <div className="text-xs text-rose-700 dark:text-rose-400 font-medium">
                          Cancelled
                        </div>
                        <div className="text-xl font-bold text-rose-700 dark:text-rose-300 mt-1">
                          {customerActivity.stats.cancelled_orders}
                        </div>
                        {customerActivity.stats.total_orders > 0 && (
                          <div className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5">
                            {customerActivity.stats.cancellation_rate}% rate
                          </div>
                        )}
                      </div>

                      <div className="bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200/80 dark:border-neutral-700/80 rounded-xl p-3 text-center">
                        <div className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                          Total Paid Spend
                        </div>
                        <div className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-100 mt-1 break-words">
                          {formatCurrency(customerActivity.stats.total_spent, 'ETB', { fallback: 'ETB 0.00' })}
                        </div>
                        {parseFloat(String(customerActivity.stats.pending_amount || '0')) > 0 && (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">
                            +{formatCurrency(customerActivity.stats.pending_amount, 'ETB')} unpaid
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mt-3 text-xs">
                      <div className="bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200/60 dark:border-neutral-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                        <span className="text-neutral-500">Avg Paid Order</span>
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {formatCurrency(customerActivity.stats.avg_order_value || 0, 'ETB', { fallback: 'ETB 0.00' })}
                        </span>
                      </div>
                      <div className="bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200/60 dark:border-neutral-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                        <span className="text-neutral-500">Reviews</span>
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {customerActivity.stats.reviews_count ?? 0}
                        </span>
                      </div>
                      <div className="bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200/60 dark:border-neutral-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                        <span className="text-neutral-500">Cart Items</span>
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {customerActivity.stats.active_cart_items ?? 0}
                        </span>
                      </div>
                      <div className="bg-neutral-50 dark:bg-neutral-800/30 border border-neutral-200/60 dark:border-neutral-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                        <span className="text-neutral-500">Last Order</span>
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {customerActivity.stats.last_order_at
                            ? new Date(customerActivity.stats.last_order_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                            : 'None'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Orders History List */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <h4 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                        Customer Orders ({customerActivity.recent_orders.length})
                      </h4>
                      <Link
                        to="/admin/orders"
                        className="text-xs text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1 font-medium"
                      >
                        <span>View in Orders Tab</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>

                    {customerActivity.recent_orders.length === 0 ? (
                      <div className="py-8 text-center border border-dashed border-neutral-200 dark:border-neutral-800 rounded-xl">
                        <ShoppingBag className="w-8 h-8 text-neutral-300 dark:text-neutral-600 mx-auto mb-2" />
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          This customer has not placed any orders yet.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {customerActivity.recent_orders.map((ord) => {
                          const isCancelled = ord.status === 'cancelled';
                          const isCompleted = ord.status === 'completed';

                          return (
                            <div
                              key={ord.id}
                              className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 text-xs ${
                                isCancelled
                                  ? 'bg-rose-50/40 border-rose-200/80 dark:bg-rose-950/20 dark:border-rose-900/60'
                                  : isCompleted
                                  ? 'bg-emerald-50/30 border-emerald-200/80 dark:bg-emerald-950/20 dark:border-emerald-900/60'
                                  : 'bg-white dark:bg-neutral-800/40 border-neutral-200 dark:border-neutral-700/80'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="font-mono font-bold text-neutral-900 dark:text-neutral-100 flex flex-wrap items-center gap-2">
                                  <span className="break-all">{ord.order_number}</span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                      isCancelled
                                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300'
                                        : isCompleted
                                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                                        : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                                    }`}
                                  >
                                    {ord.status}
                                  </span>
                                </div>
                                <div className="text-neutral-500 text-[11px] mt-0.5">
                                  {new Date(ord.created_at).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}{' '}
                                  • {ord.item_count} {ord.item_count === 1 ? 'item' : 'items'} • Payment:{' '}
                                  <span className="font-medium text-neutral-700 dark:text-neutral-300">
                                    {ord.payment_status}
                                  </span>
                                </div>
                              </div>

                              <div className="flex sm:block items-center justify-between sm:text-right shrink-0">
                                <div className="font-bold text-neutral-900 dark:text-neutral-100 text-sm">
                                  {formatCurrency(ord.total, ord.currency)}
                                </div>
                                <Link
                                  to={`/admin/orders/${ord.id}`}
                                  className="text-[11px] text-brand-600 dark:text-brand-400 hover:underline flex items-center justify-end gap-1 font-medium mt-0.5"
                                >
                                  <span>Details</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </Link>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setSelectedCustomerForActivity(null)}
                className="px-4 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
