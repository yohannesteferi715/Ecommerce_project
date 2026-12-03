import React, { useState, useEffect } from 'react';
import {
  Palette,
  Upload,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Globe,
  Sparkles,
  Save,
  Image as ImageIcon,
} from 'lucide-react';
import {
  useGetAdminBrandingQuery,
  useUpdateAdminBrandingMutation,
  useUploadBrandingLogoMutation,
  useUploadBrandingFaviconMutation,
} from '@/services/adminApi';

export const AdminBrandingPage: React.FC = () => {
  const { data: branding, isLoading, error, refetch } = useGetAdminBrandingQuery();

  const [updateBranding, { isLoading: isUpdating }] = useUpdateAdminBrandingMutation();
  const [uploadLogo, { isLoading: isUploadingLogo }] = useUploadBrandingLogoMutation();
  const [uploadFavicon, { isLoading: isUploadingFavicon }] = useUploadBrandingFaviconMutation();

  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (branding) {
      setName(branding.name || 'YoShop');
      setTagline(branding.tagline || '');
    }
  }, [branding]);

  const handleSaveText = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      await updateBranding({ name, tagline }).unwrap();
      setSuccessMessage('Store branding details updated successfully!');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setErrorMessage(err?.data?.detail || 'Failed to update store branding.');
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSuccessMessage(null);
    setErrorMessage(null);

    const formData = new FormData();
    formData.append('logo', file);

    try {
      await uploadLogo(formData).unwrap();
      setSuccessMessage('Store logo uploaded and updated successfully!');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setErrorMessage(err?.data?.detail || 'Failed to upload store logo.');
    }
  };

  const handleFaviconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSuccessMessage(null);
    setErrorMessage(null);

    const formData = new FormData();
    formData.append('favicon', file);

    try {
      await uploadFavicon(formData).unwrap();
      setSuccessMessage('Store favicon uploaded and updated successfully!');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setErrorMessage(err?.data?.detail || 'Failed to upload favicon.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Store Branding & Identity
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Customize the storefront branding, public logo, browser favicon, and marketplace identity.
          </p>
        </div>

        <button
          onClick={() => refetch()}
          className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition self-start sm:self-auto"
          title="Refresh branding"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {isLoading ? (
        <div className="p-16 text-center bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-primary-500 mb-2" />
          <p className="text-sm text-neutral-500 dark:text-neutral-400">Loading branding config...</p>
        </div>
      ) : error ? (
        <div className="p-8 text-center text-red-600 dark:text-red-400 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
          <AlertCircle className="w-8 h-8 mx-auto mb-2" />
          <p className="text-sm font-medium">Failed to load store branding.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* General Brand Details Form */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-sm">
            <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100 mb-4 flex items-center gap-2">
              <Globe className="w-4 h-4 text-primary-500" />
              General Brand Information
            </h2>
            <form onSubmit={handleSaveText} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Store Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="YoShop"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary-500 max-w-md"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Marketplace Tagline
                </label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Ethiopia's Premier Online Marketplace"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary-500 max-w-lg"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white text-sm font-medium transition shadow-sm"
                >
                  <Save className="w-4 h-4" />
                  {isUpdating ? 'Saving...' : 'Save Brand Info'}
                </button>
              </div>
            </form>
          </div>

          {/* Visual Assets (Logo & Favicon) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Store Logo Card */}
            <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-sm flex flex-col justify-between min-w-0">
              <div>
                <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 mb-1 flex items-center gap-2">
                  <Palette className="w-4 h-4 text-primary-500" />
                  Primary Logo
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">
                  Displayed in the main storefront navbar, invoice receipts, and admin header.
                </p>

                {/* Logo Preview */}
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-6 bg-neutral-50 dark:bg-neutral-950 flex items-center justify-center min-h-[140px]">
                  {branding?.logo_url ? (
                    <img
                      src={branding.logo_url}
                      alt="Store Logo"
                      className="max-h-16 max-w-full object-contain"
                    />
                  ) : (
                    <div className="text-center text-neutral-400">
                      <ImageIcon className="w-10 h-10 mx-auto stroke-1 mb-1" />
                      <span className="text-xs">No custom logo configured</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-4">
                <label className="cursor-pointer inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-sm font-medium transition">
                  <Upload className="w-4 h-4 text-neutral-500" />
                  {isUploadingLogo ? 'Uploading Logo...' : 'Upload New Logo'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    disabled={isUploadingLogo}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Favicon Card */}
            <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-sm flex flex-col justify-between min-w-0">
              <div>
                <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 mb-1 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary-500 shrink-0" />
                  Browser Favicon
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">
                  Icon rendered in the browser tab and bookmarks.
                </p>

                {/* Mock Browser Tab Preview */}
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 bg-neutral-50 dark:bg-neutral-950 flex flex-col items-center justify-center min-h-[140px]">
                  <div className="bg-white dark:bg-neutral-800 rounded-t-lg border border-neutral-300 dark:border-neutral-700 px-3 py-1.5 flex items-center gap-2 shadow-sm max-w-full overflow-hidden">
                    {branding?.favicon_url ? (
                      <img
                        src={branding.favicon_url}
                        alt="Favicon"
                        className="w-4 h-4 object-contain rounded shrink-0"
                      />
                    ) : (
                      <div className="w-4 h-4 rounded bg-primary-500 shrink-0" />
                    )}
                    <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300 truncate min-w-0">
                      {name || 'YoShop'} - Ethiopia's Premier...
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-4">
                <label className="cursor-pointer inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-sm font-medium transition">
                  <Upload className="w-4 h-4 text-neutral-500" />
                  {isUploadingFavicon ? 'Uploading Favicon...' : 'Upload New Favicon'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFaviconUpload}
                    disabled={isUploadingFavicon}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
