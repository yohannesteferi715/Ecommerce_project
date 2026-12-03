import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils';
import { AdminKnowledgeBasePage } from '../admin/AdminKnowledgeBasePage';
import * as aiApi from '@/services/aiApi';

vi.mock('@/services/aiApi', async () => {
  const actual = await vi.importActual('@/services/aiApi');
  return {
    ...actual,
    useGetAdminKnowledgeDocumentsQuery: vi.fn(),
    useGetAdminKnowledgeDocumentDetailQuery: vi.fn(),
    useCreateAdminKnowledgeDocumentMutation: vi.fn(),
    useUpdateAdminKnowledgeDocumentMutation: vi.fn(),
    useDeleteAdminKnowledgeDocumentMutation: vi.fn(),
    useToggleAdminKnowledgeDocumentActiveMutation: vi.fn(),
  };
});

describe('AdminKnowledgeBasePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(aiApi.useGetAdminKnowledgeDocumentsQuery).mockReturnValue({
      data: [
        {
          id: 'doc-1',
          document_id: 'doc-1',
          title: 'Return Policy Guide',
          document_type: 'pdf',
          category: 'returns',
          original_filename: 'returns.pdf',
          version: 1,
          is_active: true,
          processing_status: 'ready',
          processing_error: '',
          chunk_count: 3,
          uploaded_by_email: 'admin@yoshop.et',
          created_at: '2026-12-01T10:00:00Z',
          updated_at: '2026-12-01T10:00:00Z',
        },
      ],
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.mocked(aiApi.useGetAdminKnowledgeDocumentDetailQuery).mockReturnValue({
      data: undefined,
      isFetching: false,
    } as any);
    vi.mocked(aiApi.useCreateAdminKnowledgeDocumentMutation).mockReturnValue([
      vi.fn(),
      { isLoading: false } as any,
    ]);
    vi.mocked(aiApi.useUpdateAdminKnowledgeDocumentMutation).mockReturnValue([
      vi.fn(),
      { isLoading: false } as any,
    ]);
    vi.mocked(aiApi.useDeleteAdminKnowledgeDocumentMutation).mockReturnValue([
      vi.fn(),
      { isLoading: false } as any,
    ]);
    vi.mocked(aiApi.useToggleAdminKnowledgeDocumentActiveMutation).mockReturnValue([
      vi.fn(),
      { isLoading: false } as any,
    ]);
  });

  it('renders listed knowledge documents and opens Add Document modal', () => {
    renderWithProviders(<AdminKnowledgeBasePage />);

    expect(screen.getAllByText('Return Policy Guide').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('returns.pdf').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /add document \/ faq/i }));
    expect(screen.getByRole('dialog', { name: /add knowledge document/i })).toBeInTheDocument();
  });

  it('validates file extensions, auto-fills title from filename, and submits FormData upload cleanly', async () => {
    const mockCreate = vi.fn().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'new-doc' }) });
    vi.mocked(aiApi.useCreateAdminKnowledgeDocumentMutation).mockReturnValue([
      mockCreate,
      { isLoading: false } as any,
    ]);

    renderWithProviders(<AdminKnowledgeBasePage />);
    fireEvent.click(screen.getByRole('button', { name: /add document \/ faq/i }));

    const fileInput = screen.getByLabelText(/upload file/i);

    // Reject unsupported extension immediately
    const badFile = new File(['binary'], 'malware.exe', { type: 'application/octet-stream' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(screen.getByText(/unsupported file type/i)).toBeInTheDocument();

    // Valid markdown file auto-fills title cleanly
    const mdFile = new File(['# Shipping Policy\n24h delivery.'], 'shipping_policy_guide.md', {
      type: 'text/markdown',
    });
    fireEvent.change(fileInput, { target: { files: [mdFile] } });
    const titleInput = screen.getByPlaceholderText(/store return & refund policy/i) as HTMLInputElement;
    expect(titleInput.value).toBe('Shipping Policy Guide');

    fireEvent.click(screen.getByRole('button', { name: /upload & index/i }));
    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledTimes(1);
    });
    const submittedArg = mockCreate.mock.calls[0][0];
    expect(submittedArg).toBeInstanceOf(FormData);
    expect((submittedArg as FormData).get('title')).toBe('Shipping Policy Guide');
    expect((submittedArg as FormData).get('file')).toBe(mdFile);
  });

  it('displays Retry Indexing button on failed documents and re-triggers update', async () => {
    const mockUpdate = vi.fn().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'doc-fail' }) });
    vi.mocked(aiApi.useUpdateAdminKnowledgeDocumentMutation).mockReturnValue([
      mockUpdate,
      { isLoading: false } as any,
    ]);
    vi.mocked(aiApi.useGetAdminKnowledgeDocumentsQuery).mockReturnValue({
      data: [
        {
          id: 'doc-fail',
          document_id: 'doc-fail',
          title: 'Warranty Terms',
          document_type: 'pdf',
          category: 'warranty',
          original_filename: 'warranty.pdf',
          version: 1,
          is_active: true,
          processing_status: 'failed',
          processing_error: 'Gemini timeout',
          chunk_count: 0,
          uploaded_by_email: 'admin@yoshop.et',
          created_at: '2026-12-01T10:00:00Z',
          updated_at: '2026-12-01T10:00:00Z',
        },
      ],
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    renderWithProviders(<AdminKnowledgeBasePage />);
    fireEvent.click(screen.getByRole('button', { name: /retry warranty terms/i }));
    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledWith({
        id: 'doc-fail',
        body: { is_active: true },
      });
    });
  });
});
