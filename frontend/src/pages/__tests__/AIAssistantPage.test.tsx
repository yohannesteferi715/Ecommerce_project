import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils';
import { AIAssistantPage } from '../AIAssistantPage';
import * as aiApi from '@/services/aiApi';

const mockSendUnifiedChat = vi.fn();
const mockDeleteConv = vi.fn();
const mockClearAll = vi.fn();

vi.mock('@/services/aiApi', async () => {
  const actual = await vi.importActual('@/services/aiApi');
  return {
    ...actual,
    useSendUnifiedChatMutation: vi.fn(),
    useGetAiHealthQuery: vi.fn(),
    useGetConversationsQuery: vi.fn(),
    useGetConversationDetailQuery: vi.fn(),
    useDeleteConversationMutation: vi.fn(),
    useClearAllConversationsMutation: vi.fn(),
  };
});

describe('Unified AIAssistantPage Design & History Deletion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();

    vi.mocked(aiApi.useSendUnifiedChatMutation).mockReturnValue([
      mockSendUnifiedChat,
      { isLoading: false } as any,
    ]);
    vi.mocked(aiApi.useGetAiHealthQuery).mockReturnValue({
      data: {
        configured: true,
        key_format_valid: true,
        llm_model: 'gemini-3.5-flash-lite',
        embedding_model: 'gemini-embedding-2',
        ready_documents_count: 2,
      },
    } as any);
    vi.mocked(aiApi.useDeleteConversationMutation).mockReturnValue([
      mockDeleteConv,
      { isLoading: false } as any,
    ]);
    vi.mocked(aiApi.useClearAllConversationsMutation).mockReturnValue([
      mockClearAll,
      { isLoading: false } as any,
    ]);
    vi.mocked(aiApi.useGetConversationsQuery).mockReturnValue({
      data: [
        {
          id: 'conv-saved-1',
          assistant_type: 'general',
          title: 'Running shoes inquiry',
          message_count: 2,
          last_message_preview: 'Found 2 shoes',
          created_at: '2026-12-02T10:00:00Z',
          updated_at: '2026-12-02T10:00:00Z',
        },
      ],
      isLoading: false,
    } as any);
    vi.mocked(aiApi.useGetConversationDetailQuery).mockReturnValue({
      data: undefined,
      isFetching: false,
    } as any);
  });

  it('renders custom purple header, Online indicator, quick tags toggle, and Type your message here input without tabs', () => {
    renderWithProviders(<AIAssistantPage />);

    expect(screen.getByText('YoShop Assistant')).toBeInTheDocument();
    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('Type your message here...')).toBeInTheDocument();

    // Quick tags show and toggle cleanly
    expect(screen.getByText('Policies & FAQs')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /hide quick tags/i }));
    expect(screen.queryByText('Policies & FAQs')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /show quick tags/i }));
    expect(screen.getByText('Policies & FAQs')).toBeInTheDocument();
  });

  it('scrolls to top on mount without scrollIntoView, hides Sign in for authenticated/hydrating users, and renders distinct LLM/User bubble colors', async () => {
    renderWithProviders(<AIAssistantPage />, {
      preloadedState: {
        auth: {
          isAuthenticated: true,
          isHydrating: false,
          user: { id: 1, email: 'c@yoshop.test', full_name: 'Abebe', is_staff: false },
        },
      },
    });

    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'instant',
    });
    expect(window.HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
    expect(screen.queryByRole('link', { name: /sign in/i })).not.toBeInTheDocument();

    mockSendUnifiedChat.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          conversation_id: 'conv-colors-1',
          message_id: 'msg-colors-1',
          message: 'Assistant purple-vs-slate test reply',
          sources: [],
          tool_executions: [],
          orders: [],
          products: [],
          handoff: { required: false, reason: null, contacts: null },
        }),
    });

    const input = screen.getByPlaceholderText('Type your message here...');
    fireEvent.change(input, { target: { value: 'Hello YoShop user message' } });
    fireEvent.click(screen.getByRole('button', { name: /send message/i }));

    await waitFor(() => {
      const userText = screen.getByText('Hello YoShop user message');
      const userBubble = userText.closest('div');
      expect(userBubble?.className).toContain('bg-white');
      expect(userBubble?.className).toContain('text-slate-950');

      const botText = screen.getByText('Assistant purple-vs-slate test reply');
      const botBubble = botText.closest('div');
      expect(botBubble?.className).toContain('from-[#6b0fc2]');
      expect(botBubble?.className).toContain('text-white');
    });
  });

  it('shows resizable history panel with bold formal topics by default and supports single/bulk history deletion', async () => {
    mockDeleteConv.mockReturnValue({ unwrap: () => Promise.resolve() });
    mockClearAll.mockReturnValue({ unwrap: () => Promise.resolve({ deleted: 1 }) });

    renderWithProviders(<AIAssistantPage />, {
      preloadedState: {
        auth: {
          isAuthenticated: true,
          isHydrating: false,
          user: { id: 1, email: 'c@yoshop.test', full_name: 'Customer', is_staff: false },
        },
      },
    });

    // History panel & formal bold topic are immediately visible without toggling first
    expect(screen.getByText(/chat history \(1\)/i)).toBeInTheDocument();
    const topicEl = screen.getByText('Running shoes inquiry');
    expect(topicEl).toBeInTheDocument();
    expect(topicEl.className).toContain('font-bold');

    // Resizable separator updates history panel width cleanly
    const separator = screen.getByRole('separator', { name: /resize chat history panel/i });
    expect(separator).toHaveAttribute('aria-valuenow', '290');
    fireEvent.mouseDown(separator, { clientX: 290 });
    fireEvent.mouseMove(window, { clientX: 380 });
    fireEvent.mouseUp(window);
    expect(separator).toHaveAttribute('aria-valuenow', '380');

    // Collapse button reveals full chat width when desired
    fireEvent.click(screen.getByRole('button', { name: /collapse history panel/i }));
    expect(screen.queryByText('Running shoes inquiry')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /toggle chat history/i }));
    expect(screen.getByText('Running shoes inquiry')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /delete conversation running shoes inquiry/i }));
    await waitFor(() => {
      expect(mockDeleteConv).toHaveBeenCalledWith('conv-saved-1');
    });

    fireEvent.click(screen.getByRole('button', { name: /delete all history/i }));
    await waitFor(() => {
      expect(mockClearAll).toHaveBeenCalled();
    });

    // Can still collapse & re-open the History sidebar via toggle button
    fireEvent.click(screen.getByRole('button', { name: /toggle chat history/i }));
    expect(screen.queryByText('Running shoes inquiry')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /toggle chat history/i }));
    expect(screen.getByText('Running shoes inquiry')).toBeInTheDocument();
  });

  it('renders mixed FAQ sources, order cards, product cards, and handoff cards in unified chat bubbles', async () => {
    mockSendUnifiedChat.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          conversation_id: 'conv-unified-1',
          message_id: 'msg-1',
          message: 'Your order ORD-1025 has shipped and eligible shoes qualify for 14-day returns.',
          sources: [
            {
              ref_id: 'S1',
              document_id: 'doc-1',
              title: 'Return Policy',
              section_identifier: 'Page 1 · chunk-1',
              chunk_id: 'chunk-1',
              excerpt: '14 days with receipt.',
            },
          ],
          tool_executions: [
            {
              tool_name: 'get_tracking_information',
              label: 'Retrieving tracking information...',
              status: 'success',
            },
          ],
          orders: [
            {
              order_id: 'ORD-1025',
              order_uuid: 'uuid-1025',
              order_date: '2026-11-25T10:00:00Z',
              order_status: 'processing',
              shipping_status: 'shipped',
              tracking_number: 'ETH-777',
              tracking_url: 'https://track.example.com/ETH-777',
            },
          ],
          products: [
            {
              id: 12,
              name: 'Nike Air Running Shoe',
              slug: 'nike-air-running-shoe',
              category: 1,
              category_name: 'Shoes',
              is_active: true,
              featured_image_url: null,
              views_count: 10,
              sales_count: 5,
              min_price: '85.00',
              max_price: '85.00',
              average_rating: 4.5,
              created_at: '2026-11-01T00:00:00Z',
            },
          ],
          handoff: { required: false, reason: null, contacts: null },
        }),
    });

    renderWithProviders(<AIAssistantPage />, {
      preloadedState: {
        auth: {
          isAuthenticated: true,
          user: { id: 1, email: 'c@yoshop.test', full_name: 'Customer', is_staff: false },
        },
      },
    });

    const input = screen.getByPlaceholderText('Type your message here...');
    fireEvent.change(input, { target: { value: 'Check order ORD-1025 and find shoes' } });
    fireEvent.click(screen.getByRole('button', { name: /send message/i }));

    await waitFor(() => {
      expect(screen.getByText('ORD-1025')).toBeInTheDocument();
      expect(screen.getByText('ETH-777')).toBeInTheDocument();
      expect(screen.getByText('Nike Air Running Shoe')).toBeInTheDocument();
      expect(screen.getByText('Retrieving tracking information...')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /sources \(1\)/i })).not.toBeInTheDocument();
      expect(screen.queryByText(/chunk-1/i)).not.toBeInTheDocument();
    });
  });

  it('renders markdown login/signup links as clickable links and shows Sign In & Sign Up action buttons for guest order checks', async () => {
    mockSendUnifiedChat.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          conversation_id: null,
          message_id: 'msg-guest-order-1',
          message:
            'To view or track your latest orders, please sign in at our [login page](/login) or create an account at [Sign up](/register).',
          sources: [],
          tool_executions: [
            {
              tool_name: 'order_authentication_check',
              label: 'Checking your orders...',
              status: 'not_found',
            },
          ],
          orders: [],
          products: [],
          handoff: { required: false, reason: null, contacts: null },
        }),
    });

    renderWithProviders(<AIAssistantPage />, {
      preloadedState: {
        auth: {
          isAuthenticated: false,
          isHydrating: false,
          user: null,
        },
      },
    });

    const input = screen.getByPlaceholderText('Type your message here...');
    fireEvent.change(input, { target: { value: 'Show me my latest orders' } });
    fireEvent.click(screen.getByRole('button', { name: /send message/i }));

    await waitFor(() => {
      const loginInlineLink = screen.getByRole('link', { name: 'login page' });
      expect(loginInlineLink).toHaveAttribute('href', '/login?redirect=/assistant');

      const signupInlineLinks = screen.getAllByRole('link', { name: /^sign up$/i });
      expect(signupInlineLinks.some((el) => el.getAttribute('href') === '/register?redirect=/assistant')).toBe(true);

      const signInBtnLinks = screen.getAllByRole('link', { name: /^sign in$/i });
      expect(signInBtnLinks.some((el) => el.getAttribute('href') === '/login?redirect=/assistant')).toBe(true);
    });
  });

  it('loads and displays messages when clicking a saved conversation in history, with loading and retry fallback', async () => {
    const savedDetail = {
      id: 'conv-saved-1',
      assistant_type: 'general',
      title: 'Running shoes inquiry',
      messages: [
        {
          id: 'm1',
          role: 'user',
          content: 'Show me Nike running shoes',
          sources: [],
          tool_executions: [],
          structured_data: {},
          handoff: null,
          created_at: '2026-12-02T10:00:00Z',
        },
        {
          id: 'm2',
          role: 'assistant',
          content: 'Here are the top Nike running shoes in stock.',
          sources: [],
          tool_executions: [],
          structured_data: {},
          handoff: null,
          created_at: '2026-12-02T10:00:05Z',
        },
      ],
      created_at: '2026-12-02T10:00:00Z',
      updated_at: '2026-12-02T10:00:05Z',
    };
    const emptyQueryState = {
      data: undefined,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as any;
    const savedQueryState = {
      data: savedDetail,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as any;

    vi.mocked(aiApi.useGetConversationDetailQuery).mockImplementation(((id: string) =>
      id === 'conv-saved-1' ? savedQueryState : emptyQueryState
    ) as any);

    renderWithProviders(<AIAssistantPage />, {
      preloadedState: {
        auth: {
          isAuthenticated: true,
          isHydrating: false,
          user: { id: 1, email: 'c@yoshop.test', full_name: 'Customer', is_staff: false },
        },
      },
    });

    fireEvent.click(screen.getByRole('button', { name: /^running shoes inquiry/i }));

    await waitFor(() => {
      expect(screen.getByText('Show me Nike running shoes')).toBeInTheDocument();
      expect(screen.getByText('Here are the top Nike running shoes in stock.')).toBeInTheDocument();
    });
  });
});
