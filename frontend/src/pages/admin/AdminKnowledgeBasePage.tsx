import React, { useState } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  Upload,
  FileText,
  Eye,
  Pencil,
  Trash2,
  Power,
  CheckCircle2,
  AlertCircle,
  Clock,
  X,
  RefreshCw,
} from 'lucide-react';
import {
  useGetAdminKnowledgeDocumentsQuery,
  useGetAdminKnowledgeDocumentDetailQuery,
  useCreateAdminKnowledgeDocumentMutation,
  useUpdateAdminKnowledgeDocumentMutation,
  useDeleteAdminKnowledgeDocumentMutation,
  useToggleAdminKnowledgeDocumentActiveMutation,
} from '@/services/aiApi';
import type { KnowledgeDocument, KnowledgeDocumentType } from '@/types/ai';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';

const CATEGORY_OPTIONS = ['returns', 'shipping', 'payments', 'warranty', 'privacy', 'general'];
const ALLOWED_EXTENSIONS = ['.pdf', '.txt', '.md', '.markdown'];
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const extractApiError = (err: unknown, fallback: string): string => {
  const errObj = err as {
    status?: number;
    data?: Record<string, unknown> | string;
  };
  if (typeof errObj?.data === 'string' && errObj.data.trim()) {
    return errObj.data;
  }
  if (errObj?.data && typeof errObj.data === 'object') {
    const data = errObj.data;
    if (typeof data.detail === 'string' && data.detail) return data.detail;
    for (const field of ['file', 'title', 'raw_content', 'category', 'document_type', 'non_field_errors']) {
      const val = data[field];
      if (Array.isArray(val) && val.length > 0) return String(val[0]);
      if (typeof val === 'string' && val) return val;
    }
  }
  if (errObj?.status === 503 || errObj?.status === 504) {
    return 'AI indexing service is temporarily busy. Please retry in a moment.';
  }
  if (errObj?.status === 413) {
    return 'Uploaded file is too large (maximum 10 MB allowed).';
  }
  return fallback;
};

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const titleFromFilename = (filename: string): string => {
  const stem = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!stem) return '';
  return stem
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
};

export const AdminKnowledgeBasePage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');

  const {
    data: documents = [],
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetAdminKnowledgeDocumentsQuery({
    search: searchTerm.trim() || undefined,
    category: categoryFilter || undefined,
    document_type: typeFilter || undefined,
    processing_status: statusFilter || undefined,
    is_active: activeFilter || undefined,
  });

  const [createDocument, { isLoading: isCreating }] = useCreateAdminKnowledgeDocumentMutation();
  const [updateDocument, { isLoading: isUpdating }] = useUpdateAdminKnowledgeDocumentMutation();
  const [deleteDocument, { isLoading: isDeleting }] = useDeleteAdminKnowledgeDocumentMutation();
  const [toggleActive] = useToggleAdminKnowledgeDocumentActiveMutation();

  // Feedback state
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Create/Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<KnowledgeDocument | null>(null);
  const [inputMode, setInputMode] = useState<'file' | 'manual_faq'>('file');
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('returns');
  const [formRawContent, setFormRawContent] = useState('');
  const [formFile, setFormFile] = useState<File | null>(null);
  const [formIsActive, setFormIsActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  // Inspect modal state
  const [inspectDocId, setInspectDocId] = useState<string | null>(null);
  const { data: inspectedDoc, isFetching: isInspectLoading } =
    useGetAdminKnowledgeDocumentDetailQuery(inspectDocId || '', {
      skip: !inspectDocId,
    });

  // Delete confirmation state
  const [docToDelete, setDocToDelete] = useState<KnowledgeDocument | null>(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  };

  const openCreateModal = () => {
    setEditingDoc(null);
    setInputMode('file');
    setFormTitle('');
    setFormCategory('returns');
    setFormRawContent('');
    setFormFile(null);
    setFormIsActive(true);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (doc: KnowledgeDocument) => {
    setEditingDoc(doc);
    setInputMode(doc.document_type === 'manual_faq' ? 'manual_faq' : 'file');
    setFormTitle(doc.title);
    setFormCategory(doc.category || 'general');
    setFormRawContent(doc.raw_content || '');
    setFormFile(null);
    setFormIsActive(doc.is_active);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formTitle.trim()) {
      setFormError('Document title is required.');
      return;
    }

    try {
      if (editingDoc) {
        if (formFile) {
          const fd = new FormData();
          fd.append('title', formTitle.trim());
          fd.append('category', formCategory.trim() || 'general');
          fd.append('is_active', String(formIsActive));
          fd.append('file', formFile);
          await updateDocument({ id: editingDoc.id, body: fd }).unwrap();
        } else {
          const payload: {
            title: string;
            category: string;
            is_active: boolean;
            raw_content?: string;
          } = {
            title: formTitle.trim(),
            category: formCategory.trim() || 'general',
            is_active: formIsActive,
          };
          if (formRawContent.trim()) {
            payload.raw_content = formRawContent.trim();
          }
          await updateDocument({ id: editingDoc.id, body: payload }).unwrap();
        }
        showToast('success', 'Knowledge document updated successfully.');
      } else if (inputMode === 'file') {
        if (!formFile) {
          setFormError('Please select a PDF, TXT, or Markdown file to upload.');
          return;
        }
        const fd = new FormData();
        fd.append('title', formTitle.trim());
        fd.append('category', formCategory.trim() || 'general');
        fd.append('is_active', String(formIsActive));
        fd.append('file', formFile);
        await createDocument(fd).unwrap();
        showToast('success', 'Document uploaded, chunked, and embedded into Neon pgvector.');
      } else {
        if (!formRawContent.trim()) {
          setFormError('Please enter the FAQ or policy text.');
          return;
        }
        await createDocument({
          title: formTitle.trim(),
          category: formCategory.trim() || 'general',
          document_type: 'manual_faq',
          raw_content: formRawContent.trim(),
          is_active: formIsActive,
        }).unwrap();
        showToast('success', 'Manual FAQ entry indexed into the knowledge base.');
      }

      setFormOpen(false);
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to process knowledge document.'));
    }
  };

  const handleFileSelection = (selected: File | null) => {
    setFormError(null);
    if (!selected) {
      setFormFile(null);
      return;
    }
    const lowerName = selected.name.toLowerCase();
    const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!hasValidExt) {
      setFormFile(null);
      setFormError('Unsupported file type. Please choose a PDF, TXT, or Markdown (.md) file.');
      return;
    }
    if (selected.size === 0) {
      setFormFile(null);
      setFormError('The selected file is empty.');
      return;
    }
    if (selected.size > MAX_UPLOAD_BYTES) {
      setFormFile(null);
      setFormError('File exceeds the 10 MB maximum upload limit.');
      return;
    }
    setFormFile(selected);
    if (!formTitle.trim()) {
      setFormTitle(titleFromFilename(selected.name));
    }
  };

  const handleRetryIndex = async (doc: KnowledgeDocument) => {
    try {
      await updateDocument({
        id: doc.id,
        body: { is_active: doc.is_active },
      }).unwrap();
      showToast('success', `"${doc.title}" re-indexed successfully.`);
    } catch (err) {
      showToast('error', extractApiError(err, 'Could not re-index document.'));
    }
  };

  const handleToggleActive = async (doc: KnowledgeDocument) => {
    try {
      const updated = await toggleActive({ id: doc.id }).unwrap();
      showToast(
        'success',
        `"${updated.title}" is now ${updated.is_active ? 'active' : 'inactive'}.`
      );
    } catch (err) {
      showToast('error', extractApiError(err, 'Could not change document status.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!docToDelete) return;
    try {
      await deleteDocument(docToDelete.id).unwrap();
      showToast('success', `Deleted "${docToDelete.title}" and its indexed chunks.`);
      if (inspectDocId === docToDelete.id) {
        setInspectDocId(null);
      }
      setDocToDelete(null);
    } catch (err) {
      showToast('error', extractApiError(err, 'Failed to delete document.'));
    }
  };

  const renderStatusBadge = (procStatus: KnowledgeDocument['processing_status']) => {
    switch (procStatus) {
      case 'ready':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
            <CheckCircle2 className="w-3 h-3" /> Ready
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70">
            <AlertCircle className="w-3 h-3" /> Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
            <Clock className="w-3 h-3" /> {procStatus}
          </span>
        );
    }
  };

  const docTypeLabel = (t: KnowledgeDocumentType) => {
    const labels: Record<KnowledgeDocumentType, string> = {
      pdf: 'PDF',
      txt: 'TXT',
      markdown: 'Markdown',
      manual_faq: 'Manual FAQ',
    };
    return labels[t] || t;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-brand-600 dark:text-brand-400" />
            <span>AI Knowledge Base</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage store policy PDFs, Markdown/TXT guides, and manual FAQs indexed in pgvector.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
          <Button variant="primary" size="md" onClick={openCreateModal}>
            <Plus className="w-4 h-4" />
            <span>Add Document / FAQ</span>
          </Button>
        </div>
      </div>

      {toast && <Alert type={toast.type}>{toast.message}</Alert>}

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        <div className="relative sm:col-span-2 lg:col-span-2 xl:col-span-2 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search documents by title, filename, content..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-w-0 w-full text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200"
        >
          <option value="">All Categories</option>
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by document type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="min-w-0 w-full text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200"
        >
          <option value="">All Types</option>
          <option value="pdf">PDF</option>
          <option value="txt">TXT</option>
          <option value="markdown">Markdown</option>
          <option value="manual_faq">Manual FAQ</option>
        </select>

        <select
          aria-label="Filter by active status"
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value)}
          className="min-w-0 w-full text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200"
        >
          <option value="">All Status</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </select>
        <select
          aria-label="Filter by processing status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-w-0 w-full text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200"
        >
          <option value="">Any State</option>
          <option value="ready">Ready</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {/* Document List */}
      {isLoading ? (
        <div className="py-16 flex justify-center">
          <LoadingSpinner size="lg" />
        </div>
      ) : isError ? (
        <Alert type="error">
          Could not load knowledge base documents. Please check your admin permissions and try again.
        </Alert>
      ) : documents.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <FileText className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="font-bold text-slate-900 dark:text-white">No Knowledge Documents Found</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Upload your store policies (PDF, TXT, Markdown) or create manual FAQ entries so the AI FAQ assistant can answer customer questions accurately.
          </p>
          <Button variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="w-4 h-4" /> Add First Document
          </Button>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="block md:hidden space-y-3">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm break-words">
                      {doc.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
                      {docTypeLabel(doc.document_type)} • {doc.category} • v{doc.version} ({doc.chunk_count} chunks)
                    </p>
                  </div>
                  <div className="shrink-0">{renderStatusBadge(doc.processing_status)}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      doc.is_active
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {doc.is_active ? 'Active' : 'Inactive'}
                  </span>
                  <span>Updated {new Date(doc.updated_at).toLocaleDateString()}</span>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {doc.processing_status === 'failed' && (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isUpdating}
                      onClick={() => void handleRetryIndex(doc)}
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={() => setInspectDocId(doc.id)}>
                    <Eye className="w-3.5 h-3.5" /> Inspect
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => openEditModal(doc)}>
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleToggleActive(doc)}
                  >
                    <Power className="w-3.5 h-3.5" /> {doc.is_active ? 'Deactivate' : 'Activate'}
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => setDocToDelete(doc)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto custom-scrollbar shadow-2xs">
            <table className="w-full min-w-[720px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  <th className="py-3.5 px-4">Document</th>
                  <th className="py-3.5 px-4">Type & Category</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Chunks</th>
                  <th className="py-3.5 px-4">Updated</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {documents.map((doc) => (
                  <tr
                    key={doc.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">{doc.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {doc.original_filename || `ID: ${doc.document_id}`}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium mr-1.5">
                        {docTypeLabel(doc.document_type)}
                      </span>
                      <span className="text-xs text-slate-600 dark:text-slate-300 capitalize">
                        {doc.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        {renderStatusBadge(doc.processing_status)}
                        <span
                          className={`text-[11px] font-semibold ${
                            doc.is_active
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {doc.is_active ? 'Active in RAG' : 'Inactive'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      v{doc.version} • {doc.chunk_count} chunks
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      <div>{new Date(doc.updated_at).toLocaleDateString()}</div>
                      <div className="text-[11px]">
                        Uploaded {new Date(doc.created_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {doc.processing_status === 'failed' && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isUpdating}
                            onClick={() => void handleRetryIndex(doc)}
                            title="Retry Indexing"
                            aria-label={`Retry ${doc.title}`}
                          >
                            <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setInspectDocId(doc.id)}
                          title="Inspect Document"
                          aria-label={`Inspect ${doc.title}`}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(doc)}
                          title="Edit Document"
                          aria-label={`Edit ${doc.title}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleActive(doc)}
                          title={doc.is_active ? 'Deactivate' : 'Activate'}
                          aria-label={doc.is_active ? `Deactivate ${doc.title}` : `Activate ${doc.title}`}
                        >
                          <Power
                            className={`w-4 h-4 ${
                              doc.is_active ? 'text-emerald-600' : 'text-slate-400'
                            }`}
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDocToDelete(doc)}
                          title="Delete Document"
                          aria-label={`Delete ${doc.title}`}
                        >
                          <Trash2 className="w-4 h-4 text-rose-500" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Add / Edit Document Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div
            className="w-full max-w-lg max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label={editingDoc ? 'Edit Knowledge Document' : 'Add Knowledge Document'}
          >
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white min-w-0 truncate">
                {editingDoc ? 'Edit Knowledge Document' : 'Add Knowledge Document'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg shrink-0"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
              {formError && <Alert type="error">{formError}</Alert>}

              {!editingDoc && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setInputMode('file')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      inputMode === 'file'
                        ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" /> Upload PDF / TXT / MD
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('manual_faq')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      inputMode === 'manual_faq'
                        ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" /> Manual FAQ Entry
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., Store Return & Refund Policy"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {(inputMode === 'file' || editingDoc) && (
                <div className="space-y-2">
                  <label
                    htmlFor="kb-file-upload"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {editingDoc
                      ? 'Replace File (optional — .pdf, .txt, .md up to 10 MB)'
                      : 'Upload File (.pdf, .txt, .md up to 10 MB) *'}
                  </label>
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFileSelection(e.dataTransfer.files?.[0] || null);
                    }}
                    className="rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-brand-400 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 transition-colors"
                  >
                    <input
                      id="kb-file-upload"
                      type="file"
                      accept=".pdf,.txt,.md,.markdown"
                      onChange={(e) => handleFileSelection(e.target.files?.[0] || null)}
                      className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-brand-50 file:text-brand-700 file:font-semibold hover:file:bg-brand-100"
                    />
                    {formFile && (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs">
                        <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                          {formFile.name} ({formatFileSize(formFile.size)})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleFileSelection(null)}
                          className="text-slate-400 hover:text-rose-600 shrink-0"
                          aria-label="Clear selected file"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(inputMode === 'manual_faq' || editingDoc) && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {editingDoc ? 'Policy / FAQ Content (optional update)' : 'Policy / FAQ Content *'}
                  </label>
                  <textarea
                    rows={6}
                    value={formRawContent}
                    onChange={(e) => setFormRawContent(e.target.value)}
                    placeholder="Enter clear store policy text or FAQ Q&A details..."
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span>Active for customer FAQ retrieval</span>
              </label>

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button variant="ghost" onClick={() => setFormOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" isLoading={isCreating || isUpdating}>
                  {editingDoc ? 'Save & Re-index' : 'Upload & Index'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspect Document & Chunks Modal */}
      {inspectDocId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div
            className="w-full max-w-2xl max-h-[85vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Inspect Knowledge Document"
          >
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white min-w-0 truncate">
                {inspectedDoc?.title || 'Inspect Document'}
              </h2>
              <button
                type="button"
                onClick={() => setInspectDocId(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg shrink-0"
                aria-label="Close inspection dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-sm">
              {isInspectLoading || !inspectedDoc ? (
                <div className="py-10 flex justify-center">
                  <LoadingSpinner />
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs">
                    <div className="min-w-0">
                      <p className="text-slate-400">Document ID</p>
                      <p className="font-mono text-[11px] break-all">{inspectedDoc.document_id}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-slate-400">Type / Category</p>
                      <p className="font-semibold break-words">
                        {docTypeLabel(inspectedDoc.document_type)} • {inspectedDoc.category}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-slate-400">Version / Chunks</p>
                      <p className="font-semibold">
                        v{inspectedDoc.version} ({inspectedDoc.chunk_count} chunks)
                      </p>
                    </div>
                  </div>

                  {inspectedDoc.processing_error && (
                    <Alert type="error">{inspectedDoc.processing_error}</Alert>
                  )}

                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Indexed Chunks ({inspectedDoc.chunks?.length || 0})
                    </h3>
                    <div className="space-y-2">
                      {(inspectedDoc.chunks || []).map((ch) => (
                        <div
                          key={ch.id}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 text-xs space-y-1"
                        >
                          <div className="flex flex-wrap justify-between gap-2 font-semibold text-brand-700 dark:text-brand-300">
                            <span className="min-w-0 break-words">{ch.section_identifier}</span>
                            <span className="shrink-0">#{ch.chunk_index}</span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
                            {ch.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(docToDelete)}
        title="Delete Knowledge Document"
        message={`Are you sure you want to permanently delete "${docToDelete?.title}"? All indexed vector chunks for this document will be removed immediately.`}
        confirmText="Delete Document"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDocToDelete(null)}
      />
    </div>
  );
};
