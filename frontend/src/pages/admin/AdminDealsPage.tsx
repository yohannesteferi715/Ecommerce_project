import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Flame,
  Plus,
  Search,
  Filter,
  Sparkles,
  Ban,
  Trash2,
  AlertTriangle,
  X,
  Calendar,
  Clock,
  ArrowRight,
  Info,
  Tag,
  Zap,
} from 'lucide-react';
import {
  useGetAdminDealsQuery,
  useCreateAdminDealMutation,
  useCancelAdminDealMutation,
  useDeleteAdminDealMutation,
} from '@/services/adminApi';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { Deal, DealStatus, CreateDealInput } from '@/types/deals';

const toLocalISOString = (date: Date): string => {
  const pad = (n: number) => n.toString().padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
};

export const AdminDealsPage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page] = useState(1);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [dealToCancel, setDealToCancel] = useState<Deal | null>(null);
  const [dealToDelete, setDealToDelete] = useState<Deal | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Form State for Creating a Deal
  const [formData, setFormData] = useState<CreateDealInput>({
    name: '',
    description: '',
    start_date: '',
    end_date: '',
    status: 'ACTIVE',
    is_featured: false,
  });

  const { data: dealsData, isLoading, isError, refetch } = useGetAdminDealsQuery({
    page,
    status: statusFilter || undefined,
    search: search || undefined,
  });

  const [createDeal, { isLoading: isCreating }] = useCreateAdminDealMutation();
  const [cancelDeal, { isLoading: isCancelling }] = useCancelAdminDealMutation();
  const [deleteDeal, { isLoading: isDeleting }] = useDeleteAdminDealMutation();

  const deals = dealsData?.results || [];

  // Duration & Scheduling Helper
  const getScheduleSummary = () => {
    if (!formData.start_date || !formData.end_date) return null;
    const start = new Date(formData.start_date).getTime();
    const end = new Date(formData.end_date).getTime();
    if (isNaN(start) || isNaN(end)) return null;

    if (end <= start) {
      return {
        isValid: false,
        message: 'End date & time must be strictly later than start date & time.',
      };
    }

    const diffMinutes = Math.floor((end - start) / (1000 * 60));
    const days = Math.floor(diffMinutes / (60 * 24));
    const hours = Math.floor((diffMinutes % (60 * 24)) / 60);
    const minutes = diffMinutes % 60;

    const parts: string[] = [];
    if (days > 0) parts.push(`${days} day${days > 1 ? 's' : ''}`);
    if (hours > 0) parts.push(`${hours} hr${hours > 1 ? 's' : ''}`);
    if (minutes > 0 && days === 0) parts.push(`${minutes} min${minutes > 1 ? 's' : ''}`);

    const now = Date.now();
    const isImmediate = start <= now + 60000;

    return {
      isValid: true,
      durationText: parts.join(', ') || 'Under 1 minute',
      totalHours: Math.round((end - start) / (1000 * 3600)),
      isImmediate,
      formattedStart: new Date(formData.start_date).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      formattedEnd: new Date(formData.end_date).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  };

  const scheduleSummary = getScheduleSummary();

  // Quick Calendar Presets
  const applyPreset = (preset: '24h' | '48h' | '7d' | '14d') => {
    const now = new Date();
    let start = formData.start_date ? new Date(formData.start_date) : now;
    if (isNaN(start.getTime()) || start.getTime() < now.getTime() - 60000) {
      start = now;
    }

    let end = new Date(start);
    switch (preset) {
      case '24h':
        end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
        break;
      case '48h':
        end = new Date(start.getTime() + 48 * 60 * 60 * 1000);
        break;
      case '7d':
        end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
        break;
      case '14d':
        end = new Date(start.getTime() + 14 * 24 * 60 * 60 * 1000);
        break;
    }

    setFormData((prev) => ({
      ...prev,
      start_date: toLocalISOString(start),
      end_date: toLocalISOString(end),
    }));
  };

  const handleOpenCreateModal = () => {
    setActionError(null);
    // Pre-populate with immediate start and 3-day duration if unset
    const now = new Date();
    const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    setFormData({
      name: '',
      description: '',
      start_date: toLocalISOString(now),
      end_date: toLocalISOString(threeDaysLater),
      status: 'ACTIVE',
      is_featured: false,
    });
    setIsCreateModalOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);

    if (!formData.name.trim()) {
      setActionError('Campaign name is required.');
      return;
    }
    if (!formData.start_date || !formData.end_date) {
      setActionError('Start and end dates are required.');
      return;
    }
    if (new Date(formData.end_date) <= new Date(formData.start_date)) {
      setActionError('End date must be strictly after start date.');
      return;
    }

    try {
      const created = await createDeal({
        ...formData,
        start_date: new Date(formData.start_date).toISOString(),
        end_date: new Date(formData.end_date).toISOString(),
      }).unwrap();
      setIsCreateModalOpen(false);
      setFormData({
        name: '',
        description: '',
        start_date: '',
        end_date: '',
        status: 'ACTIVE',
        is_featured: false,
      });
      // Navigate to the detail page to assign variants
      navigate(`/admin/deals/${created.id}`);
    } catch (err: any) {
      setActionError(err?.data?.detail || err?.data?.end_date || 'Failed to create deal campaign.');
    }
  };

  const handleCancelConfirm = async () => {
    if (!dealToCancel) return;
    try {
      await cancelDeal(dealToCancel.id).unwrap();
      setDealToCancel(null);
      refetch();
    } catch (err: any) {
      setActionError(err?.data?.detail || 'Failed to cancel deal.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!dealToDelete) return;
    try {
      await deleteDeal(dealToDelete.id).unwrap();
      setDealToDelete(null);
      refetch();
    } catch (err: any) {
      setActionError(err?.data?.detail || 'Failed to delete deal.');
    }
  };

  const getStatusBadge = (status: DealStatus, dynamicStatus: DealStatus) => {
    if (status === 'CANCELLED') {
      return <Badge variant="danger">Cancelled</Badge>;
    }
    if (status === 'DRAFT') {
      return <Badge variant="default">Draft</Badge>;
    }
    switch (dynamicStatus) {
      case 'ACTIVE':
        return <Badge variant="success">Active</Badge>;
      case 'SCHEDULED':
        return <Badge variant="warning">Scheduled</Badge>;
      case 'ENDED':
        return <Badge variant="default">Ended</Badge>;
      default:
        return <Badge variant="default">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Flame className="w-7 h-7 text-rose-500 fill-current shrink-0" />
            <span>Deal Sales & Promotions</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage flash sales, campaign priority overrides, and limited quota pricing.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={handleOpenCreateModal}
          className="flex items-center gap-2 self-start sm:self-auto rounded-xl shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>New Deal Campaign</span>
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search campaigns by name..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 shrink-0">
            <Filter className="w-4 h-4 text-slate-400" />
            <span>Status:</span>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex-1 md:flex-initial min-w-0 px-3.5 py-2.5 rounded-xl text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="DRAFT">Draft</option>
            <option value="ENDED">Ended</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Error Banner */}
      {actionError && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError(null)} className="text-rose-500 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Table Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
            <LoadingSpinner size="lg" />
            <span className="text-sm">Loading campaigns...</span>
          </div>
        ) : isError ? (
          <div className="py-16 text-center text-rose-600 text-sm">
            Failed to load deal campaigns. Please refresh.
          </div>
        ) : deals.length === 0 ? (
          <div className="py-20 text-center space-y-3">
            <Flame className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-base font-bold text-slate-700 dark:text-slate-300">No deal campaigns found</h3>
            <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
              Create a new promotional campaign to offer time-limited overriding discounts.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Deals Cards */}
            <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {deals.map((deal) => (
                <div key={deal.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/admin/deals/${deal.id}`}
                        className="font-bold text-sm text-slate-900 dark:text-slate-100 hover:text-brand-600 dark:hover:text-brand-400 break-words"
                      >
                        {deal.name}
                      </Link>
                      {deal.description && (
                        <p className="text-xs text-slate-400 dark:text-slate-500 line-clamp-2 mt-0.5 break-words">
                          {deal.description}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0">{getStatusBadge(deal.status || 'ACTIVE', deal.dynamic_status)}</div>
                  </div>

                  <div className="text-xs font-mono text-slate-600 dark:text-slate-400 space-y-0.5">
                    <div>Start: {new Date(deal.start_date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</div>
                    <div>End: {new Date(deal.end_date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-300">
                      <span>Variants: <strong>{deal.item_count || 0}</strong></span>
                      <span>Sold: <strong>{deal.total_sold || 0}</strong></span>
                      {deal.is_featured && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                          <Sparkles className="w-3.5 h-3.5" /> Featured
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Link to={`/admin/deals/${deal.id}`}>
                        <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs">
                          Manage
                        </Button>
                      </Link>
                      {deal.status !== 'CANCELLED' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDealToCancel(deal)}
                          className="h-8 px-2 text-rose-600 border-rose-200 hover:bg-rose-50"
                          title="Cancel Campaign"
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      {(deal.status === 'DRAFT' || (deal.total_sold === 0 && deal.status !== 'ACTIVE')) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDealToDelete(deal)}
                          className="h-8 px-2 text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                          title="Delete Draft"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto custom-scrollbar">
              <table className="w-full min-w-[740px] text-left text-sm text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50/80 dark:bg-slate-800/80 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap">
                  <tr>
                    <th className="py-3.5 px-4">Campaign</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Time Window</th>
                    <th className="py-3.5 px-4 text-center">Variants</th>
                    <th className="py-3.5 px-4 text-center">Total Sold</th>
                    <th className="py-3.5 px-4">Featured</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {deals.map((deal) => (
                    <tr key={deal.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100 min-w-[180px]">
                        <Link
                          to={`/admin/deals/${deal.id}`}
                          className="hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                        >
                          {deal.name}
                        </Link>
                        {deal.description && (
                          <p className="text-xs text-slate-400 dark:text-slate-500 font-normal line-clamp-1 mt-0.5">
                            {deal.description}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getStatusBadge(deal.status || 'ACTIVE', deal.dynamic_status)}
                      </td>
                      <td className="py-3.5 px-4 text-xs space-y-0.5 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <div>Start: {new Date(deal.start_date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</div>
                        <div>End: {new Date(deal.end_date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</div>
                      </td>
                      <td className="py-3.5 px-4 text-center font-medium whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs">
                          {deal.item_count || 0}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {deal.total_sold || 0}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {deal.is_featured ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                            <Sparkles className="w-3.5 h-3.5" /> Yes
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-slate-500">No</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <Link to={`/admin/deals/${deal.id}`}>
                            <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs">
                              Manage
                            </Button>
                          </Link>
                          {deal.status !== 'CANCELLED' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setDealToCancel(deal)}
                              className="h-8 px-2 text-rose-600 border-rose-200 hover:bg-rose-50"
                              title="Cancel Campaign"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </Button>
                          )}
                          {(deal.status === 'DRAFT' || (deal.total_sold === 0 && deal.status !== 'ACTIVE')) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setDealToDelete(deal)}
                              className="h-8 px-2 text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                              title="Delete Draft"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Create Campaign Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-8 space-y-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            {/* Modal Header */}
            <div className="flex items-start sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center text-rose-500 shadow-xs shrink-0">
                  <Flame className="w-6 h-6 fill-current" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 truncate">
                    Create Deal Campaign
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border border-brand-200 dark:border-brand-800">
                      Step 1: Campaign & Schedule
                    </span>
                    <span className="text-slate-400 dark:text-slate-500 text-xs">→ Step 2: Assign Variants</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-6">
              {/* SECTION 1: Campaign Identity */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                  <Tag className="w-3.5 h-3.5" />
                  <span>1. Campaign Details</span>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Campaign Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Holiday Mega Flash Sale"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all shadow-xs"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Campaign Description
                    </label>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      Visible in promotional highlights
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Describe this promotional campaign (e.g. Exclusive flash discounts on handcrafted Ethiopian leather & apparel)..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all resize-none shadow-xs leading-relaxed"
                  />
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_featured}
                      onChange={(e) => setFormData({ ...formData, is_featured: e.target.checked })}
                      className="mt-0.5 rounded text-brand-600 focus:ring-brand-500 h-4 w-4"
                    />
                    <div>
                      <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                        <Sparkles className="w-4 h-4 text-amber-500" />
                        Featured Deal Campaign
                      </span>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Pin to hero carousel and top promotional badges across the storefront.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* SECTION 2: Schedule & Calendar Workflow */}
              <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>2. Promotion Schedule & Calendars</span>
                  </div>
                </div>

                {/* Quick Presets Bar */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">Quick Duration Presets:</span>
                    <span>Click to auto-schedule</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => applyPreset('24h')}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-1.5 shadow-2xs"
                    >
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      24h Flash
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset('48h')}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-1.5 shadow-2xs"
                    >
                      <Flame className="w-3.5 h-3.5 text-rose-500" />
                      48h Weekend
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset('7d')}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-1.5 shadow-2xs"
                    >
                      <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                      7 Days Week
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset('14d')}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-1.5 shadow-2xs"
                    >
                      <Clock className="w-3.5 h-3.5 text-emerald-500" />
                      14 Days Promo
                    </button>
                  </div>
                </div>

                {/* Calendar Pickers */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                      <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Start Date & Time *</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, start_date: toLocalISOString(new Date()) }))}
                        className="text-[11px] font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                      >
                        Set to Now
                      </button>
                    </div>
                    <input
                      type="datetime-local"
                      required
                      value={formData.start_date}
                      onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                      className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 [color-scheme:light] dark:[color-scheme:dark] transition-all shadow-xs"
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                      <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>End Date & Time *</span>
                      </label>
                    </div>
                    <input
                      type="datetime-local"
                      required
                      value={formData.end_date}
                      onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                      className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 [color-scheme:light] dark:[color-scheme:dark] transition-all shadow-xs"
                    />
                  </div>
                </div>

                {/* Real-time Schedule Calculation & Validation Card */}
                {scheduleSummary && (
                  <div>
                    {!scheduleSummary.isValid ? (
                      <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                        <span>{scheduleSummary.message}</span>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                            <Clock className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                            <span>
                              Total Duration: <strong className="text-slate-900 dark:text-slate-100">{scheduleSummary.durationText}</strong>
                              <span className="text-slate-500 dark:text-slate-400 ml-1">({scheduleSummary.totalHours} hrs)</span>
                            </span>
                          </div>
                          <div>
                            {scheduleSummary.isImmediate ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                Active Immediately
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                Scheduled ({scheduleSummary.formattedStart})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* SECTION 3: Next Step Guidance */}
              <div className="p-3.5 rounded-2xl bg-brand-50/60 dark:bg-brand-950/30 border border-brand-200 dark:border-brand-900/50 text-xs text-brand-900 dark:text-brand-200 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-brand-600 dark:text-brand-400 mt-0.5 flex-shrink-0" />
                <div className="space-y-1">
                  <div className="font-semibold text-brand-950 dark:text-brand-100">
                    Next Step: Variant Selection & Priority Pricing
                  </div>
                  <div className="text-brand-800/90 dark:text-brand-300 leading-relaxed">
                    Once created, you will immediately choose product variants, set deal prices, and assign quota limits. Deal Sale prices take absolute priority over standard variant discounts with zero stacking.
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="rounded-xl dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isCreating || (scheduleSummary !== null && !scheduleSummary.isValid)}
                  className="rounded-xl flex items-center gap-1.5 shadow-sm"
                >
                  {isCreating ? (
                    <LoadingSpinner size="sm" />
                  ) : (
                    <>
                      <span>Create & Add Variants</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {dealToCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <Ban className="w-6 h-6 shrink-0" />
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">Cancel Campaign?</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 break-words">
              Are you sure you want to cancel <strong>{dealToCancel.name}</strong>?
              Active deal prices will immediately cease, and variants will revert to their regular or standard discount prices.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setDealToCancel(null)} className="dark:border-slate-700 dark:text-slate-300">
                Keep Active
              </Button>
              <Button
                variant="danger"
                disabled={isCancelling}
                onClick={handleCancelConfirm}
              >
                {isCancelling ? <LoadingSpinner size="sm" /> : 'Confirm Cancellation'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {dealToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <Trash2 className="w-6 h-6 shrink-0" />
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">Delete Campaign?</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 break-words">
              Permanently delete draft campaign <strong>{dealToDelete.name}</strong>?
            </p>
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setDealToDelete(null)} className="dark:border-slate-700 dark:text-slate-300">
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={isDeleting}
                onClick={handleDeleteConfirm}
              >
                {isDeleting ? <LoadingSpinner size="sm" /> : 'Delete Draft'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
