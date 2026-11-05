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
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Flame className="w-7 h-7 text-rose-500 fill-current" />
            Deal Sales & Promotions
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage flash sales, campaign priority overrides, and limited quota pricing.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => {
            setActionError(null);
            setIsCreateModalOpen(true);
          }}
          className="flex items-center gap-2 self-start sm:self-auto rounded-xl shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>New Deal Campaign</span>
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search campaigns by name..."
            className="w-full pl-9 pr-4 py-2 rounded-xl text-sm border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Filter className="w-4 h-4 text-slate-400" />
            <span>Status:</span>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-sm border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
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
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between">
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
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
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
            <Flame className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-700">No deal campaigns found</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Create a new promotional campaign to offer time-limited overriding discounts.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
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
              <tbody className="divide-y divide-slate-100">
                {deals.map((deal) => (
                  <tr key={deal.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      <Link
                        to={`/admin/deals/${deal.id}`}
                        className="hover:text-brand-600 transition-colors"
                      >
                        {deal.name}
                      </Link>
                      {deal.description && (
                        <p className="text-xs text-slate-400 font-normal line-clamp-1 mt-0.5">
                          {deal.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {getStatusBadge(deal.status || 'ACTIVE', deal.dynamic_status)}
                    </td>
                    <td className="py-3.5 px-4 text-xs space-y-0.5 font-mono text-slate-700">
                      <div>Start: {new Date(deal.start_date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</div>
                      <div>End: {new Date(deal.end_date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-medium">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs">
                        {deal.item_count || 0}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center font-medium text-slate-800">
                      {deal.total_sold || 0}
                    </td>
                    <td className="py-3.5 px-4">
                      {deal.is_featured ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                          <Sparkles className="w-3.5 h-3.5" /> Yes
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">No</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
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
        )}
      </div>

      {/* Create Campaign Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Flame className="w-5 h-5 text-rose-500 fill-current" />
                Create New Deal Campaign
              </h3>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Campaign Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Holiday Mega Flash Sale"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Brief summary of the promotion..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Start Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formData.start_date}
                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    End Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formData.end_date}
                    onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={formData.is_featured}
                    onChange={(e) => setFormData({ ...formData, is_featured: e.target.checked })}
                    className="rounded text-brand-600 focus:ring-brand-500 h-4 w-4"
                  />
                  <span>Featured Campaign (Hero/Flash Badge)</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isCreating}
                  className="rounded-xl"
                >
                  {isCreating ? <LoadingSpinner size="sm" /> : 'Create & Add Variants'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {dealToCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center gap-3 text-rose-600">
              <Ban className="w-6 h-6" />
              <h3 className="text-lg font-extrabold text-slate-900">Cancel Campaign?</h3>
            </div>
            <p className="text-sm text-slate-600">
              Are you sure you want to cancel <strong>{dealToCancel.name}</strong>?
              Active deal prices will immediately cease, and variants will revert to their regular or standard discount prices.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setDealToCancel(null)}>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center gap-3 text-rose-600">
              <Trash2 className="w-6 h-6" />
              <h3 className="text-lg font-extrabold text-slate-900">Delete Campaign?</h3>
            </div>
            <p className="text-sm text-slate-600">
              Permanently delete draft campaign <strong>{dealToDelete.name}</strong>?
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setDealToDelete(null)}>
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
