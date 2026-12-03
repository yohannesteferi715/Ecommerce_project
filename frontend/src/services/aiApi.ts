import { baseApi } from './baseApi';
import type {
  AIConversationDetail,
  AIConversationSummary,
  AIHealthStatus,
  AISearchRequest,
  AISearchResponse,
  FAQChatRequest,
  FAQChatResponse,
  KnowledgeDocument,
  KnowledgeDocumentQueryParams,
  OrderChatRequest,
  OrderChatResponse,
  UnifiedChatRequest,
  UnifiedChatResponse,
} from '@/types/ai';

export const aiApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // ------------------------------------------------------------------------
    // Admin Knowledge Base Management (Feature 1)
    // ------------------------------------------------------------------------
    getAdminKnowledgeDocuments: builder.query<KnowledgeDocument[], KnowledgeDocumentQueryParams | void>({
      query: (params) => ({
        url: '/ai/admin/documents/',
        method: 'GET',
        params: params || undefined,
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: 'KnowledgeDoc' as const, id })),
              { type: 'KnowledgeDoc', id: 'LIST' },
            ]
          : [{ type: 'KnowledgeDoc', id: 'LIST' }],
    }),

    getAdminKnowledgeDocumentDetail: builder.query<KnowledgeDocument, string>({
      query: (id) => ({
        url: `/ai/admin/documents/${id}/`,
        method: 'GET',
      }),
      providesTags: (_res, _err, id) => [{ type: 'KnowledgeDoc', id }],
    }),

    createAdminKnowledgeDocument: builder.mutation<
      KnowledgeDocument,
      FormData | { title: string; category?: string; document_type?: string; raw_content?: string; is_active?: boolean }
    >({
      query: (body) => ({
        url: '/ai/admin/documents/',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'KnowledgeDoc', id: 'LIST' }],
    }),

    updateAdminKnowledgeDocument: builder.mutation<
      KnowledgeDocument,
      {
        id: string;
        body:
          | FormData
          | { title?: string; category?: string; raw_content?: string; is_active?: boolean };
      }
    >({
      query: ({ id, body }) => ({
        url: `/ai/admin/documents/${id}/`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'KnowledgeDoc', id },
        { type: 'KnowledgeDoc', id: 'LIST' },
      ],
    }),

    deleteAdminKnowledgeDocument: builder.mutation<void, string>({
      query: (id) => ({
        url: `/ai/admin/documents/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: 'KnowledgeDoc', id: 'LIST' }],
    }),

    toggleAdminKnowledgeDocumentActive: builder.mutation<
      KnowledgeDocument,
      { id: string; is_active?: boolean }
    >({
      query: ({ id, is_active }) => ({
        url: `/ai/admin/documents/${id}/toggle-active/`,
        method: 'POST',
        body: is_active !== undefined ? { is_active } : {},
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'KnowledgeDoc', id },
        { type: 'KnowledgeDoc', id: 'LIST' },
      ],
    }),

    // ------------------------------------------------------------------------
    // Customer FAQ & Policy RAG Chat (Feature 1)
    // ------------------------------------------------------------------------
    sendFaqChat: builder.mutation<FAQChatResponse, FAQChatRequest>({
      query: (body) => ({
        url: '/ai/faq/chat/',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'AIConversation', id: 'LIST' }],
    }),

    // ------------------------------------------------------------------------
    // Customer Order Tracking Chat (Feature 2)
    // ------------------------------------------------------------------------
    sendOrderTrackingChat: builder.mutation<OrderChatResponse, OrderChatRequest>({
      query: (body) => ({
        url: '/ai/orders/chat/',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'AIConversation', id: 'LIST' }],
    }),

    // ------------------------------------------------------------------------
    // Persistent Customer Conversation History (Features 1 & 2)
    // ------------------------------------------------------------------------
    getConversations: builder.query<AIConversationSummary[], { assistant_type?: string } | void>({
      query: (params) => ({
        url: '/ai/conversations/',
        method: 'GET',
        params: params || undefined,
      }),
      providesTags: [{ type: 'AIConversation', id: 'LIST' }],
    }),

    getConversationDetail: builder.query<AIConversationDetail, string>({
      query: (id) => ({
        url: `/ai/conversations/${id}/`,
        method: 'GET',
      }),
      providesTags: (_res, _err, id) => [{ type: 'AIConversation', id }],
    }),

    deleteConversation: builder.mutation<void, string>({
      query: (id) => ({
        url: `/ai/conversations/${id}/`,
        method: 'DELETE',
      }),
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          aiApi.util.updateQueryData('getConversations', undefined, (draft) =>
            draft.filter((item) => item.id !== id)
          )
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
      invalidatesTags: (_res, _err, id) => [
        { type: 'AIConversation', id: 'LIST' },
        { type: 'AIConversation', id },
      ],
    }),

    clearAllConversations: builder.mutation<{ deleted: number }, void>({
      query: () => ({
        url: '/ai/conversations/',
        method: 'DELETE',
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          aiApi.util.updateQueryData('getConversations', undefined, () => [])
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
      invalidatesTags: [{ type: 'AIConversation', id: 'LIST' }],
    }),

    // ------------------------------------------------------------------------
    // Unified Customer Assistant & Health
    // ------------------------------------------------------------------------
    sendUnifiedChat: builder.mutation<UnifiedChatResponse, UnifiedChatRequest>({
      query: (body) => ({
        url: '/ai/chat/',
        method: 'POST',
        body,
      }),
      invalidatesTags: (res) =>
        res?.conversation_id
          ? [
              { type: 'AIConversation', id: 'LIST' },
              { type: 'AIConversation', id: res.conversation_id },
            ]
          : [{ type: 'AIConversation', id: 'LIST' }],
    }),

    getAiHealth: builder.query<AIHealthStatus, { verify?: boolean } | void>({
      query: (params) => ({
        url: '/ai/health/',
        method: 'GET',
        params: params?.verify ? { verify: 'true' } : undefined,
      }),
    }),

    // ------------------------------------------------------------------------
    // AI Product Search + Human Handoff (Feature 3)
    // ------------------------------------------------------------------------
    aiProductSearch: builder.mutation<AISearchResponse, AISearchRequest>({
      query: (body) => ({
        url: '/ai-search/',
        method: 'POST',
        body,
      }),
    }),
  }),
});

export const {
  useGetAdminKnowledgeDocumentsQuery,
  useGetAdminKnowledgeDocumentDetailQuery,
  useCreateAdminKnowledgeDocumentMutation,
  useUpdateAdminKnowledgeDocumentMutation,
  useDeleteAdminKnowledgeDocumentMutation,
  useToggleAdminKnowledgeDocumentActiveMutation,
  useSendUnifiedChatMutation,
  useGetAiHealthQuery,
  useSendFaqChatMutation,
  useSendOrderTrackingChatMutation,
  useGetConversationsQuery,
  useGetConversationDetailQuery,
  useDeleteConversationMutation,
  useClearAllConversationsMutation,
  useAiProductSearchMutation,
} = aiApi;
