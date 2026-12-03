import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Package,
  Layers,
  Upload,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import {
  useGetAdminProductDetailQuery,
  useGetAdminCategoriesQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useCreateVariantMutation,
  useUpdateVariantMutation,
  useDeleteVariantMutation,
  useUploadProductImageMutation,
  useDeleteProductImageMutation,
} from '@/services/adminApi';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import type { CreateVariantInput } from '@/types/admin';
import { formatCurrency } from '@/utils/currency';

export const AdminProductFormPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const isEditing = Boolean(slug);
  const navigate = useNavigate();

  // Queries
  const { data: categories = [] } = useGetAdminCategoriesQuery();
  const {
    data: product,
    isLoading: isProductLoading,
    refetch: refetchProduct,
  } = useGetAdminProductDetailQuery(slug || '', { skip: !isEditing });

  // Mutations
  const [createProduct, { isLoading: isCreating }] = useCreateProductMutation();
  const [updateProduct, { isLoading: isUpdating }] = useUpdateProductMutation();
  const [createVariant, { isLoading: isCreatingVariant }] = useCreateVariantMutation();
  const [updateVariant] = useUpdateVariantMutation();
  const [deleteVariant] = useDeleteVariantMutation();
  const [uploadImage] = useUploadProductImageMutation();
  const [deleteImage] = useDeleteProductImageMutation();

  // Product Form State
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [featuredImageFile, setFeaturedImageFile] = useState<File | null>(null);
  const [featuredImagePreview, setFeaturedImagePreview] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Variant Modal State
  const [variantModalOpen, setVariantModalOpen] = useState(false);
  const [editingVariantId, setEditingVariantId] = useState<number | null>(null);
  const [variantForm, setVariantForm] = useState<Partial<CreateVariantInput>>({
    sku: '',
    price: '',
    discount_price: '',
    stock: 0,
    dimensions: '',
    weight: '',
    is_active: true,
  });

  // Delete confirmations
  const [deleteVariantId, setDeleteVariantId] = useState<number | null>(null);

  // Populate data when editing
  useEffect(() => {
    if (product) {
      setName(product.name || '');
      setCategoryId(product.category || '');
      setDescription(product.description || '');
      setIsActive(product.is_active ?? true);
      setFeaturedImagePreview(product.featured_image_url || null);
    }
  }, [product]);

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    if (!name.trim()) {
      setStatusMessage({ type: 'error', text: 'Product name is required.' });
      return;
    }

    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      if (categoryId) formData.append('category', categoryId.toString());
      formData.append('description', description);
      formData.append('is_active', isActive.toString());
      if (featuredImageFile) {
        formData.append('featured_image', featuredImageFile);
      }

      if (isEditing && slug) {
        const updated = await updateProduct({ slug, body: formData }).unwrap();
        setStatusMessage({ type: 'success', text: 'Product updated successfully.' });
        if (updated.slug !== slug) {
          navigate(`/admin/products/${updated.slug}/edit`, { replace: true });
        }
      } else {
        const created = await createProduct(formData).unwrap();
        setStatusMessage({ type: 'success', text: 'Product created successfully! You can now add variants and gallery images.' });
        navigate(`/admin/products/${created.slug}/edit`, { replace: true });
      }
    } catch (err: unknown) {
      const apiErr = err as { data?: Record<string, string[]> };
      const errText = apiErr.data
        ? Object.entries(apiErr.data)
            .map(([k, v]) => `${k}: ${v.join(' ')}`)
            .join(' | ')
        : 'Failed to save product.';
      setStatusMessage({ type: 'error', text: errText });
    }
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFeaturedImageFile(file);
      setFeaturedImagePreview(URL.createObjectURL(file));
    }
  };

  // Gallery Image Upload
  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !product) return;

    try {
      const formData = new FormData();
      formData.append('product', product.id.toString());
      formData.append('image', file);
      formData.append('alt_text', product.name);
      await uploadImage(formData).unwrap();
      refetchProduct();
    } catch {
      setStatusMessage({ type: 'error', text: 'Failed to upload gallery image.' });
    }
  };

  // Variant submit
  const handleVariantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;

    try {
      if (editingVariantId) {
        await updateVariant({
          id: editingVariantId,
          body: {
            sku: variantForm.sku,
            price: variantForm.price,
            discount_price: variantForm.discount_price || null,
            stock: Number(variantForm.stock || 0),
            dimensions: variantForm.dimensions || '',
            weight: variantForm.weight || null,
            is_active: variantForm.is_active,
          },
        }).unwrap();
      } else {
        await createVariant({
          product: product.id,
          sku: variantForm.sku || `SKU-${Date.now().toString().slice(-6)}`,
          price: variantForm.price || '0',
          discount_price: variantForm.discount_price || null,
          stock: Number(variantForm.stock || 0),
          dimensions: variantForm.dimensions || '',
          weight: variantForm.weight || null,
          is_active: variantForm.is_active ?? true,
        }).unwrap();
      }
      setVariantModalOpen(false);
      setEditingVariantId(null);
      refetchProduct();
    } catch {
      setStatusMessage({ type: 'error', text: 'Failed to save variant.' });
    }
  };

  if (isEditing && isProductLoading) {
    return (
      <div className="p-12 text-center">
        <LoadingSpinner size="lg" className="text-brand-600 mx-auto" />
        <p className="text-sm font-medium text-slate-400 mt-3">Loading product details...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16">
      {/* Back button & Title */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/admin/products"
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white break-words">
              {isEditing ? `Edit Product: ${product?.name}` : 'Create New Product'}
            </h1>
            <p className="text-xs text-slate-400 break-all">
              {isEditing ? `Slug: ${slug}` : 'Fill in the merchandise specifications below.'}
            </p>
          </div>
        </div>
      </div>

      {/* Notification Banner */}
      {statusMessage && (
        <div
          className={`p-4 rounded-2xl flex items-center gap-3 text-sm font-medium ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
          )}
          <span className="flex-1 min-w-0 break-words">{statusMessage.text}</span>
          <button type="button" onClick={() => setStatusMessage(null)} className="shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Product Info Form */}
      <form onSubmit={handleProductSubmit} className="space-y-6">
        <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Package className="w-4 h-4 text-brand-600" /> Basic Information
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Product Name */}
            <div className="space-y-1.5 md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Product Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Royal Habesha Kemis with Golden Tibeb"
                required
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
              />
            </div>

            {/* Category */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Department / Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : '')}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
              >
                <option value="">Select Category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Visibility Toggle */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Store Visibility
              </label>
              <label className="flex items-center gap-3 p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500"
                />
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {isActive ? 'Active on Storefront' : 'Hidden / Draft'}
                </span>
              </label>
            </div>

            {/* Description */}
            <div className="space-y-1.5 md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Product Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="Authentic handcrafted Ethiopian shema cotton, tailored Tibeb patterns..."
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 font-normal leading-relaxed"
              />
            </div>

            {/* Featured Image Upload */}
            <div className="space-y-1.5 md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Primary Featured Image
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {featuredImagePreview && (
                  <div className="w-20 h-20 rounded-xl bg-slate-100 overflow-hidden border border-slate-200 dark:border-slate-700 flex-shrink-0">
                    <img src={featuredImagePreview} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                )}
                <label className="flex-1 w-full flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-brand-500 rounded-2xl cursor-pointer bg-slate-50/50 dark:bg-slate-800/40 transition-colors text-center">
                  <Upload className="w-6 h-6 text-slate-400 mb-1" />
                  <span className="text-xs font-semibold text-brand-600">Click to upload photo</span>
                  <span className="text-[11px] text-slate-400">PNG, JPG, WebP up to 10MB</span>
                  <input type="file" accept="image/*" onChange={handleImageFileChange} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isCreating || isUpdating}
              className="rounded-xl px-6 gap-2"
            >
              <Save className="w-4 h-4" /> {isEditing ? 'Save Changes' : 'Create Product'}
            </Button>
          </div>
        </div>
      </form>

      {/* Sub-section: Product Variants (Available when editing) */}
      {isEditing && product && (
        <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-brand-600 shrink-0" /> Product Variants & Inventory
              </h2>
              <p className="text-xs text-slate-400">Manage SKUs, stock quantities, and pricing tiers.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingVariantId(null);
                setVariantForm({
                  sku: `SKU-${Date.now().toString().slice(-6)}`,
                  price: '',
                  discount_price: '',
                  stock: 10,
                  dimensions: '',
                  weight: '',
                  is_active: true,
                });
                setVariantModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-300 hover:bg-brand-100 font-semibold text-xs transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Add Variant
            </button>
          </div>

          {product.variants?.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
              No variants defined. Add at least one variant with a price and stock quantity.
            </div>
          ) : (
            <>
              {/* Mobile Variants Card List */}
              <div className="block md:hidden space-y-2.5">
                {product.variants?.map((v) => (
                  <div key={v.id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold font-mono text-slate-800 dark:text-slate-200 break-all min-w-0">{v.sku}</span>
                      <span
                        className={`font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                          v.stock > 0
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-400'
                        }`}
                      >
                        {v.stock} units
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-x-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{formatCurrency(v.price)}</span>
                        {v.discount_price && (
                          <span className="text-emerald-600 dark:text-emerald-400">Disc: {formatCurrency(v.discount_price)}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-500 capitalize">{v.is_active ? 'Active' : 'Inactive'}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVariantId(v.id);
                            setVariantForm({
                              sku: v.sku,
                              price: v.price,
                              discount_price: v.discount_price || '',
                              stock: v.stock,
                              dimensions: v.dimensions || '',
                              weight: v.weight || '',
                              is_active: v.is_active,
                            });
                            setVariantModalOpen(true);
                          }}
                          className="px-2 py-1 text-brand-600 hover:bg-brand-50 rounded font-semibold"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteVariantId(v.id)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto custom-scrollbar">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                      <th className="py-2.5 px-3">SKU</th>
                      <th className="py-2.5 px-3">Regular Price</th>
                      <th className="py-2.5 px-3">Discount Price</th>
                      <th className="py-2.5 px-3">Stock</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                    {product.variants?.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {v.sku}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">{formatCurrency(v.price)}</td>
                        <td className="py-2.5 px-3 text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {v.discount_price ? formatCurrency(v.discount_price) : '—'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`font-semibold px-2 py-0.5 rounded-md ${
                              v.stock > 0
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-400'
                            }`}
                          >
                            {v.stock} units
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="text-slate-500 capitalize">{v.is_active ? 'Active' : 'Inactive'}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVariantId(v.id);
                                setVariantForm({
                                  sku: v.sku,
                                  price: v.price,
                                  discount_price: v.discount_price || '',
                                  stock: v.stock,
                                  dimensions: v.dimensions || '',
                                  weight: v.weight || '',
                                  is_active: v.is_active,
                                });
                                setVariantModalOpen(true);
                              }}
                              className="p-1 text-brand-600 hover:bg-brand-50 rounded"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteVariantId(v.id)}
                              className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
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
      )}

      {/* Sub-section: Product Gallery Images (Available when editing) */}
      {isEditing && product && (
        <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Upload className="w-4 h-4 text-brand-600 shrink-0" /> Additional Gallery Images
              </h2>
              <p className="text-xs text-slate-400">Additional angle and lifestyle photos for customers.</p>
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-300 hover:bg-brand-100 font-semibold text-xs cursor-pointer transition-colors shrink-0">
              <Plus className="w-3.5 h-3.5" /> Upload Image
              <input type="file" accept="image/*" onChange={handleGalleryUpload} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {product.images?.map((img) => (
              <div
                key={img.id}
                className="relative group rounded-xl overflow-hidden aspect-square border border-slate-200 dark:border-slate-800 bg-slate-50"
              >
                <img src={img.image} alt={img.alt_text} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={async () => {
                    await deleteImage(img.id);
                    refetchProduct();
                  }}
                  className="absolute top-1.5 right-1.5 p-1.5 bg-rose-600 text-white rounded-lg opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shadow-xs"
                  title="Delete image"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add / Edit Variant Modal */}
      {variantModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white min-w-0 truncate">
                {editingVariantId ? 'Edit Product Variant' : 'Create Variant'}
              </h3>
              <button
                type="button"
                onClick={() => setVariantModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleVariantSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  SKU Code
                </label>
                <input
                  type="text"
                  value={variantForm.sku}
                  onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })}
                  placeholder="e.g. HAB-DRS-001"
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Price (ETB) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={variantForm.price}
                    onChange={(e) => setVariantForm({ ...variantForm, price: e.target.value })}
                    placeholder="2500.00"
                    required
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Discount Price (ETB)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={variantForm.discount_price || ''}
                    onChange={(e) => setVariantForm({ ...variantForm, discount_price: e.target.value })}
                    placeholder="Optional"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Inventory Stock <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={variantForm.stock}
                    onChange={(e) => setVariantForm({ ...variantForm, stock: Number(e.target.value) })}
                    placeholder="10"
                    required
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Dimensions
                  </label>
                  <input
                    type="text"
                    value={variantForm.dimensions || ''}
                    onChange={(e) => setVariantForm({ ...variantForm, dimensions: e.target.value })}
                    placeholder="e.g. M, L, XL"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="variantActive"
                  checked={variantForm.is_active}
                  onChange={(e) => setVariantForm({ ...variantForm, is_active: e.target.checked })}
                  className="w-4 h-4 rounded text-brand-600"
                />
                <label htmlFor="variantActive" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Active for purchase
                </label>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setVariantModalOpen(false)}
                  className="px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <Button type="submit" variant="primary" size="sm" isLoading={isCreatingVariant} className="rounded-xl px-4">
                  Save Variant
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Variant Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteVariantId)}
        title="Delete Variant"
        message="Are you sure you want to delete this variant SKU? This will remove its inventory and price record."
        confirmLabel="Delete Variant"
        isDangerous
        onConfirm={async () => {
          if (deleteVariantId) {
            await deleteVariant(deleteVariantId);
            setDeleteVariantId(null);
            refetchProduct();
          }
        }}
        onCancel={() => setDeleteVariantId(null)}
      />
    </div>
  );
};
