import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Plus,
  Upload,
  Edit2,
  Trash2,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  X,
  Sparkles,
} from 'lucide-react';
import {
  useGetAdminBannersQuery,
  useCreateAdminBannerMutation,
  useUpdateAdminBannerMutation,
  useDeleteAdminBannerMutation,
  useUploadBannerPhotoMutation,
  useGetAdminCategoriesQuery,
} from '@/services/adminApi';
import type { HeroBanner } from '@/types/catalog';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';

export const AdminBannersPage: React.FC = () => {
  const { data: banners = [], isLoading, error, refetch } = useGetAdminBannersQuery();
  const { data: categories = [] } = useGetAdminCategoriesQuery();

  const [createBanner, { isLoading: isCreating }] = useCreateAdminBannerMutation();
  const [updateBanner, { isLoading: isUpdating }] = useUpdateAdminBannerMutation();
  const [deleteBanner, { isLoading: isDeleting }] = useDeleteAdminBannerMutation();
  const [uploadPhoto, { isLoading: isUploadingPhoto }] = useUploadBannerPhotoMutation();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<HeroBanner | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);

  const [formData, setFormData] = useState<Partial<HeroBanner>>({
    title: '',
    subtitle: '',
    tag: '',
    price_note: '',
    target_url: '',
    accent_glow: 'rgba(124, 58, 237, 0.45)',
    sort_order: 0,
    is_active: true,
    category: null,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HeroBanner | null>(null);

  const handleOpenCreate = () => {
    setEditingBanner(null);
    setSelectedFile(null);
    setFilePreview(null);
    setFormData({
      title: '',
      subtitle: '',
      tag: 'NEW ARRIVAL',
      price_note: '',
      target_url: '/products',
      accent_glow: 'rgba(124, 58, 237, 0.45)',
      sort_order: 0,
      is_active: true,
      category: null,
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (banner: HeroBanner) => {
    setEditingBanner(banner);
    setSelectedFile(null);
    setFilePreview(null);
    setFormData({
      title: banner.title,
      subtitle: banner.subtitle,
      tag: banner.tag,
      price_note: banner.price_note,
      target_url: banner.target_url || banner.link_url || '',
      accent_glow: banner.accent_glow || 'rgba(124, 58, 237, 0.45)',
      sort_order: banner.sort_order ?? 0,
      is_active: banner.is_active,
      category: banner.category,
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setFilePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.title?.trim()) {
      setFormError('Banner title is required.');
      return;
    }

    try {
      let savedBanner: HeroBanner;
      if (editingBanner) {
        savedBanner = await updateBanner({
          id: editingBanner.id,
          body: {
            ...formData,
            category: formData.category ? Number(formData.category) : null,
          },
        }).unwrap();
      } else {
        savedBanner = await createBanner({
          ...formData,
          category: formData.category ? Number(formData.category) : null,
        }).unwrap();
      }

      // If a new photo file was chosen, upload it now
      if (selectedFile) {
        const photoData = new FormData();
        photoData.append('photo', selectedFile);
        await uploadPhoto({ id: savedBanner.id, formData: photoData }).unwrap();
      }

      setIsModalOpen(false);
      setEditingBanner(null);
    } catch (err: any) {
      setFormError(
        err?.data?.detail || err?.data?.message || 'Failed to save hero banner. Please check fields.'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteBanner(deleteTarget.id).unwrap();
      setDeleteTarget(null);
    } catch (err: any) {
      alert(err?.data?.detail || 'Failed to delete banner.');
    }
  };

  const handleToggleActive = async (banner: HeroBanner) => {
    try {
      await updateBanner({
        id: banner.id,
        body: { is_active: !banner.is_active },
      }).unwrap();
    } catch (err: any) {
      alert(err?.data?.detail || 'Failed to update banner status.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Hero Slider Banners
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Manage the promotional banners, imagery, callouts, and target destinations on the storefront homepage slider.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
            title="Refresh banners"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-medium text-sm transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Slide Banner
          </button>
        </div>
      </div>

      {/* Grid of Banners */}
      {isLoading ? (
        <div className="p-12 text-center bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-primary-500 mb-2" />
          <p className="text-sm text-neutral-500 dark:text-neutral-400">Loading hero banners...</p>
        </div>
      ) : error ? (
        <div className="p-8 text-center text-red-600 dark:text-red-400 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
          <AlertCircle className="w-8 h-8 mx-auto mb-2" />
          <p className="text-sm font-medium">Failed to load slider banners.</p>
        </div>
      ) : banners.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
          <ImageIcon className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-3" />
          <h3 className="text-base font-semibold text-neutral-800 dark:text-neutral-200">
            No banners yet
          </h3>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm mx-auto">
            Upload banner slides to populate the interactive homepage hero carousel.
          </p>
          <button
            onClick={handleOpenCreate}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition"
          >
            <Plus className="w-4 h-4" />
            Add First Slide
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {banners.map((banner) => (
            <div
              key={banner.id}
              className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden shadow-sm flex flex-col hover:shadow-md transition"
            >
              {/* Image Preview Container */}
              <div className="relative aspect-[16/9] bg-neutral-100 dark:bg-neutral-800 overflow-hidden group">
                {banner.image_url ? (
                  <img
                    src={banner.image_url}
                    alt={banner.title}
                    className="w-full h-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-neutral-400">
                    <ImageIcon className="w-10 h-10 stroke-1" />
                  </div>
                )}

                {/* Badges on preview */}
                <div className="absolute top-3 left-3 right-3 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-black/60 backdrop-blur-md text-white border border-white/20 max-w-full truncate">
                      {banner.tag || 'SLIDE'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-mono font-semibold bg-primary-600/90 text-white shrink-0">
                      Order #{banner.sort_order}
                    </span>
                  </div>

                  <button
                    onClick={() => handleToggleActive(banner)}
                    className={`pointer-events-auto shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md transition ${
                      banner.is_active
                        ? 'bg-emerald-500/90 text-white hover:bg-emerald-600'
                        : 'bg-neutral-800/80 text-neutral-300 hover:bg-neutral-700'
                    }`}
                  >
                    {banner.is_active ? 'Active' : 'Inactive'}
                  </button>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="min-w-0">
                  <h3 className="font-bold text-base text-neutral-900 dark:text-neutral-100 line-clamp-1">
                    {banner.title}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 line-clamp-2">
                    {banner.subtitle || 'No subtitle specified'}
                  </p>

                  {banner.price_note && (
                    <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 text-xs font-medium">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>{banner.price_note}</span>
                    </div>
                  )}

                  <div className="mt-3 flex items-center gap-1 text-xs text-primary-600 dark:text-primary-400 font-mono min-w-0">
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate min-w-0">{banner.target_url || banner.link_url || '/'}</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-neutral-100 dark:border-neutral-800">
                  <span className="text-xs text-neutral-400 font-mono">ID: #{banner.id}</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenEdit(banner)}
                      className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:text-primary-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                      title="Edit banner"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(banner)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                      title="Delete banner"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl w-full max-w-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
              <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 min-w-0 truncate">
                {editingBanner ? 'Edit Hero Banner' : 'Create New Hero Banner'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Photo Upload with Preview */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Banner Photo
                </label>
                <div className="border-2 border-dashed border-neutral-300 dark:border-neutral-700 rounded-xl p-4 text-center hover:border-primary-500 transition">
                  {filePreview || (editingBanner && editingBanner.image_url) ? (
                    <div className="space-y-3">
                      <img
                        src={filePreview || editingBanner?.image_url}
                        alt="Banner Preview"
                        className="w-full max-h-48 object-cover rounded-lg shadow-sm"
                      />
                      <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 transition">
                        <Upload className="w-3.5 h-3.5" />
                        Change Photo
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                      </label>
                    </div>
                  ) : (
                    <label className="cursor-pointer flex flex-col items-center justify-center py-4">
                      <Upload className="w-8 h-8 text-neutral-400 mb-2" />
                      <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        Upload high-resolution banner photo
                      </span>
                      <span className="text-xs text-neutral-400 mt-1">
                        PNG, JPG, WebP up to 5MB (1920x800 recommended)
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Headline Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.title || ''}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Authentic Ethiopian Yirgacheffe Coffee"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Subtitle / Supporting Text
                </label>
                <input
                  type="text"
                  value={formData.subtitle || ''}
                  onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                  placeholder="e.g. Single-origin roasted to perfection with notes of bergamot & jasmine"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Eyebrow Tag
                  </label>
                  <input
                    type="text"
                    value={formData.tag || ''}
                    onChange={(e) => setFormData({ ...formData, tag: e.target.value })}
                    placeholder="e.g. NEW HARVEST, HOT DEAL"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Price Note
                  </label>
                  <input
                    type="text"
                    value={formData.price_note || ''}
                    onChange={(e) => setFormData({ ...formData, price_note: e.target.value })}
                    placeholder="e.g. From 450 ETB"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Target URL
                  </label>
                  <input
                    type="text"
                    value={formData.target_url || ''}
                    onChange={(e) => setFormData({ ...formData, target_url: e.target.value })}
                    placeholder="e.g. /products?category=coffee"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Linked Category
                  </label>
                  <select
                    value={formData.category ?? ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        category: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="">None</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={formData.sort_order ?? 0}
                    onChange={(e) =>
                      setFormData({ ...formData, sort_order: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>

                <div className="flex items-center pt-2 sm:pt-6">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                    />
                    <span className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                      Active on Storefront
                    </span>
                  </label>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 text-sm font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating || isUpdating || isUploadingPhoto}
                  className="px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white text-sm font-medium transition shadow-sm"
                >
                  {isCreating || isUpdating || isUploadingPhoto
                    ? 'Saving...'
                    : editingBanner
                    ? 'Update Banner'
                    : 'Create Banner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete Slider Banner"
        message={`Are you sure you want to delete the banner "${deleteTarget?.title}"? It will immediately disappear from the homepage carousel.`}
        confirmText={isDeleting ? 'Deleting...' : 'Delete Banner'}
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};
