import React, { useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Flame,
  ArrowLeft,
  Plus,
  Ban,
  Trash2,
  Sparkles,
  Search,
  AlertCircle,
  AlertTriangle,
  X,
  Package,
} from 'lucide-react';
import {
  useGetAdminDealByIdQuery,
  useCancelAdminDealMutation,
  useAddAdminDealItemMutation,
  useDeleteAdminDealItemMutation,
  useGetAllVariantsQuery,
} from '@/services/adminApi';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { DealItem } from '@/types/deals';
import { formatCurrency } from '@/utils/currency';

export const AdminDealDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const dealId = Number(id);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [itemToRemove, setItemToRemove] = useState<DealItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Add Item Form State
  const [productSearch, setProductSearch] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [dealPrice, setDealPrice] = useState('');
  const [quantityLimit, setQuantityLimit] = useState<string>('');

  // Queries & Mutations
  const { data: deal, isLoading, isError, refetch } = useGetAdminDealByIdQuery(dealId, {
    skip: isNaN(dealId),
  });

  const { data: variantsData } = useGetAllVariantsQuery(undefined, {
    skip: !isAddModalOpen,
  });

  const [cancelDeal, { isLoading: isCancelling }] = useCancelAdminDealMutation();
  const [addDealItem, { isLoading: isAddingItem }] = useAddAdminDealItemMutation();
  const [deleteDealItem, { isLoading: isDeletingItem }] = useDeleteAdminDealItemMutation();

  // Flatten all variants from loaded products for easy selection
  const allVariants = useMemo(() => {
    if (!variantsData || !Array.isArray(variantsData)) return [];
    return variantsData.map((v) => ({
      variantId: v.id,
      sku: v.sku,
      productName: (v as any).product_name || `Variant ${v.sku}`,
      regularPrice: parseFloat(v.price),
      existingDiscountPrice: v.discount_price ? parseFloat(v.discount_price) : null,
      stock: v.stock,
    }));
  }, [variantsData]);

  // Filtered variants for search inside modal
  const filteredVariants = useMemo(() => {
    if (!productSearch.trim()) return allVariants.slice(0, 30);
    const q = productSearch.toLowerCase();
    return allVariants
      .filter((v) => v.productName.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q))
      .slice(0, 30);
  }, [allVariants, productSearch]);

  const selectedVariant = useMemo(() => {
    if (!selectedVariantId) return null;
    return allVariants.find((v) => v.variantId === selectedVariantId) || null;
  }, [allVariants, selectedVariantId]);

  // Live discount preview calculation
  const discountPreview = useMemo(() => {
    if (!selectedVariant || !dealPrice) return null;
    const numPrice = parseFloat(dealPrice);
    if (isNaN(numPrice) || numPrice <= 0 || numPrice >= selectedVariant.regularPrice) {
      return null;
    }
    const pct = ((selectedVariant.regularPrice - numPrice) / selectedVariant.regularPrice) * 100;
    return Math.round(pct * 10) / 10;
  }, [selectedVariant, dealPrice]);

  const handleAddItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);

    if (!selectedVariantId || !selectedVariant) {
      setActionError('Please select a product variant.');
      return;
    }

    const priceNum = parseFloat(dealPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      setActionError('Please enter a valid deal price greater than 0.');
      return;
    }

    if (priceNum >= selectedVariant.regularPrice) {
      setActionError(`Deal price (${formatCurrency(priceNum)}) must be strictly lower than regular price (${formatCurrency(selectedVariant.regularPrice)}).`);
      return;
    }

    try {
      await addDealItem({
        deal_id: dealId,
        variant_id: selectedVariantId,
        deal_price: priceNum.toFixed(2),
        quantity_limit: quantityLimit ? parseInt(quantityLimit, 10) : null,
      }).unwrap();

      setIsAddModalOpen(false);
      setSelectedVariantId(null);
      setDealPrice('');
      setQuantityLimit('');
      setProductSearch('');
      refetch();
    } catch (err: any) {
      const msg =
        err?.data?.variant_id ||
        err?.data?.deal_price ||
        err?.data?.detail ||
        'Failed to add variant to campaign.';
      setActionError(Array.isArray(msg) ? msg.join(' ') : String(msg));
    }
  };

  const handleRemoveConfirm = async () => {
    if (!itemToRemove) return;
    try {
      await deleteDealItem({ dealId, itemId: itemToRemove.id }).unwrap();
      setItemToRemove(null);
      refetch();
    } catch (err: any) {
      setActionError(err?.data?.detail || 'Failed to remove variant from campaign.');
    }
  };

  const handleCancelDeal = async () => {
    if (!window.confirm('Are you sure you want to cancel this campaign? Participating items will immediately lose promotional pricing.')) {
      return;
    }
    try {
      await cancelDeal(dealId).unwrap();
      refetch();
    } catch (err: any) {
      setActionError(err?.data?.detail || 'Failed to cancel deal.');
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
        <LoadingSpinner size="lg" />
        <span className="text-sm">Loading campaign details...</span>
      </div>
    );
  }

  if (isError || !deal) {
    return (
      <div className="p-8 rounded-3xl bg-rose-50 border border-rose-200 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
        <h3 className="text-lg font-bold text-rose-900">Campaign Not Found</h3>
        <p className="text-sm text-rose-700">
          The requested deal campaign does not exist or has been removed.
        </p>
        <Link to="/admin/deals">
          <Button variant="outline" size="sm">
            Back to Campaigns
          </Button>
        </Link>
      </div>
    );
  }

  const items = deal.items || [];

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/admin/deals"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to All Deal Campaigns
          </Link>
          <div className="flex items-center gap-3 flex-wrap min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2 min-w-0 break-words">
              <Flame className="w-6 h-6 text-rose-500 fill-current shrink-0" />
              <span className="min-w-0 break-words">{deal.name}</span>
            </h1>
            <Badge
              variant={
                deal.status === 'CANCELLED'
                  ? 'danger'
                  : deal.dynamic_status === 'ACTIVE'
                  ? 'success'
                  : 'warning'
              }
            >
              {deal.status === 'CANCELLED' ? 'Cancelled' : deal.dynamic_status}
            </Badge>
            {deal.is_featured && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                <Sparkles className="w-3 h-3 text-amber-500" /> Featured
              </span>
            )}
          </div>
          {deal.description && (
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-3xl break-words">{deal.description}</p>
          )}
        </div>

        {/* Campaign Actions */}
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {deal.status !== 'CANCELLED' && (
            <Button
              variant="outline"
              size="sm"
              disabled={isCancelling}
              onClick={handleCancelDeal}
              className="text-rose-600 border-rose-200 hover:bg-rose-50 rounded-xl flex items-center gap-1.5"
            >
              <Ban className="w-4 h-4" />
              <span>Cancel Campaign</span>
            </Button>
          )}
          {deal.status !== 'CANCELLED' && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setActionError(null);
                setIsAddModalOpen(true);
              }}
              className="rounded-xl flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Add Variant</span>
            </Button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Participating Items
          </span>
          <div className="text-2xl font-black text-slate-900 dark:text-slate-100">{items.length}</div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Variants assigned to this deal</span>
        </Card>

        <Card className="p-5 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Total Units Sold
          </span>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{deal.total_sold || 0}</div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Purchased at deal sale price</span>
        </Card>

        <Card className="p-5 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Campaign Window
          </span>
          <div className="text-xs font-mono font-medium text-slate-800 dark:text-slate-200 space-y-0.5 mt-1">
            <div>Start: {new Date(deal.start_date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</div>
            <div>End: {new Date(deal.end_date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</div>
          </div>
        </Card>
      </div>

      {/* Error Alert */}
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

      {/* Participating Variants Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Participating Products & Variants
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Deal price takes absolute priority over existing variant discounts.
            </p>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Package className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">No variants in this deal yet</h4>
            <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
              Add individual product variants to offer overriding promotional pricing for this campaign.
            </p>
            {deal.status !== 'CANCELLED' && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsAddModalOpen(true)}
                className="rounded-xl mt-2"
              >
                <Plus className="w-4 h-4 mr-1.5" /> Add First Variant
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((item) => {
                const reg = parseFloat(item.variant.regular_price);
                const dealPr = parseFloat(item.deal_price);
                const ordDiscount = item.variant.existing_discount_price
                  ? parseFloat(item.variant.existing_discount_price)
                  : null;
                return (
                  <div key={item.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 break-words">
                          {item.variant.product_name}
                        </div>
                        <div className="text-xs font-mono text-slate-500 dark:text-slate-400 break-all">
                          SKU: {item.variant.sku}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shrink-0">
                        -{Math.round(item.discount_percentage)}%
                      </span>
                    </div>

                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <div className="space-x-2">
                        <span className="font-mono font-bold text-rose-600 dark:text-rose-400 text-sm">
                          {formatCurrency(dealPr)}
                        </span>
                        <span className="font-mono text-slate-400 line-through">
                          {formatCurrency(reg)}
                        </span>
                      </div>
                      {ordDiscount && (
                        <span className="text-amber-700 dark:text-amber-400 font-mono">
                          Ord: {formatCurrency(ordDiscount)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <div className="flex flex-wrap gap-3 text-slate-600 dark:text-slate-300">
                        <span>Sold: <strong className="text-emerald-600 dark:text-emerald-400">{item.quantity_sold}</strong></span>
                        <span>Limit: {item.quantity_limit !== null ? item.quantity_limit : 'Unlimited'}</span>
                        <span>Rem: {item.remaining_quantity !== null ? item.remaining_quantity : `Stock (${item.variant.stock})`}</span>
                      </div>
                      {item.quantity_sold === 0 ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setItemToRemove(item)}
                          className="h-8 px-2.5 text-slate-500 hover:text-rose-600"
                          title="Remove Variant"
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-1" /> Remove
                        </Button>
                      ) : (
                        <span className="text-slate-400 italic">Recorded sales</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto custom-scrollbar">
              <table className="w-full min-w-[760px] text-left text-sm text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap">
                  <tr>
                    <th className="py-3 px-4">SKU / Product</th>
                    <th className="py-3 px-4">Base Regular Price</th>
                    <th className="py-3 px-4">Ordinary Discount</th>
                    <th className="py-3 px-4">Deal Sale Price</th>
                    <th className="py-3 px-4">Discount %</th>
                    <th className="py-3 px-4 text-center">Quota Limit</th>
                    <th className="py-3 px-4 text-center">Sold</th>
                    <th className="py-3 px-4 text-center">Remaining</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((item) => {
                    const reg = parseFloat(item.variant.regular_price);
                    const dealPr = parseFloat(item.deal_price);
                    const ordDiscount = item.variant.existing_discount_price
                      ? parseFloat(item.variant.existing_discount_price)
                      : null;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {item.variant.product_name}
                          </div>
                          <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                            SKU: {item.variant.sku}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {formatCurrency(reg)}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs whitespace-nowrap">
                          {ordDiscount ? (
                            <span className="text-amber-700 dark:text-amber-400 font-medium">
                              {formatCurrency(ordDiscount)} (Overridden)
                            </span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">None</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-rose-600 dark:text-rose-400 text-base whitespace-nowrap">
                          {formatCurrency(dealPr)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                            -{Math.round(item.discount_percentage)}%
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.quantity_limit !== null ? (
                            <span>{item.quantity_limit}</span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500 text-xs">Unlimited</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {item.quantity_sold}
                        </td>
                        <td className="py-3.5 px-4 text-center font-medium whitespace-nowrap">
                          {item.remaining_quantity !== null ? (
                            <span
                              className={
                                item.remaining_quantity === 0
                                  ? 'text-rose-600 dark:text-rose-400 font-bold'
                                  : 'text-slate-800 dark:text-slate-200'
                              }
                            >
                              {item.remaining_quantity}
                            </span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500 text-xs">Stock ({item.variant.stock})</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {item.quantity_sold === 0 ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setItemToRemove(item)}
                              className="h-8 px-2 text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 dark:hover:bg-rose-950/40 dark:border-slate-700"
                              title="Remove Variant"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-slate-500 font-medium italic">
                              Recorded sales
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add Variant Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-4 sm:p-8 space-y-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2 min-w-0">
                <Plus className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
                <span className="truncate">Add Variant to {deal.name}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddItemSubmit} className="space-y-5">
              {/* Variant Picker */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  1. Search & Select Variant *
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search product name or SKU..."
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-xs"
                  />
                </div>

                <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                  {filteredVariants.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400 dark:text-slate-500">
                      No matching variants found.
                    </div>
                  ) : (
                    filteredVariants.map((v) => {
                      const isSelected = selectedVariantId === v.variantId;
                      return (
                        <div
                          key={v.variantId}
                          onClick={() => setSelectedVariantId(v.variantId)}
                          className={`p-3 text-xs cursor-pointer flex items-center justify-between gap-3 transition-colors ${
                            isSelected
                              ? 'bg-brand-50 dark:bg-brand-950/50 border-l-4 border-brand-600 font-semibold'
                              : 'hover:bg-white dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">{v.productName}</div>
                            <div className="font-mono text-slate-500 dark:text-slate-400 text-[11px] truncate">SKU: {v.sku}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono text-slate-800 dark:text-slate-200 font-medium">
                              Base: {formatCurrency(v.regularPrice)}
                            </div>
                            {v.existingDiscountPrice && (
                              <div className="text-[10px] text-amber-600 dark:text-amber-400">
                                Disc: {formatCurrency(v.existingDiscountPrice)}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Price Preview Card */}
              {selectedVariant && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
                    Selected Variant Pricing Info
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-slate-600 dark:text-slate-300">Regular Base Price:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      {formatCurrency(selectedVariant.regularPrice)}
                    </span>
                  </div>
                  {selectedVariant.existingDiscountPrice && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-700 dark:text-amber-400">
                      <span>Existing Variant Discount Price:</span>
                      <span className="font-mono">
                        {formatCurrency(selectedVariant.existingDiscountPrice)}
                      </span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>Current Inventory Stock:</span>
                    <span className="font-medium text-slate-700 dark:text-slate-200">{selectedVariant.stock} units</span>
                  </div>
                </div>
              )}

              {/* Pricing & Limit Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    2. Deal Sale Price (ETB) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="e.g. 1800.00"
                    value={dealPrice}
                    onChange={(e) => setDealPrice(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-xs"
                  />
                  {discountPreview !== null && (
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 mt-1">
                      🔥 Deal provides {discountPreview}% savings over regular price
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    3. Promotional Quota Limit
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Optional (Unlimited)"
                    value={quantityLimit}
                    onChange={(e) => setQuantityLimit(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-xs"
                  />
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                    Max quantity sold at deal price before reverting.
                  </p>
                </div>
              </div>

              {/* Priority Notice */}
              <div className="p-3.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/70 text-purple-900 dark:text-purple-200 text-xs leading-relaxed">
                <strong>Core Business Rule:</strong> Once added, this Deal Sale price will override
                any existing discounts on this variant without stacking.
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddModalOpen(false)}
                  className="rounded-xl dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isAddingItem || !selectedVariantId}
                  className="rounded-xl"
                >
                  {isAddingItem ? <LoadingSpinner size="sm" /> : 'Confirm & Add Variant'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Confirmation Modal */}
      {itemToRemove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <Trash2 className="w-6 h-6 shrink-0" />
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 min-w-0 break-words">Remove Variant from Deal?</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 break-words">
              Remove <strong>{itemToRemove.variant.product_name}</strong> (SKU: <span className="break-all">{itemToRemove.variant.sku}</span>)
              from this campaign? It will revert to regular/standard discount pricing.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setItemToRemove(null)} className="dark:border-slate-700 dark:text-slate-300">
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={isDeletingItem}
                onClick={handleRemoveConfirm}
              >
                {isDeletingItem ? <LoadingSpinner size="sm" /> : 'Remove'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
