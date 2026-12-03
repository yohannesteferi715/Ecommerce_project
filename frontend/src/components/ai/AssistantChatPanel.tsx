import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Send,
  Trash2,
  RotateCcw,
  History,
  X,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  MessageSquare,
  PanelLeftClose,
} from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import {
  selectCurrentUser,
  selectIsAuthenticated,
  selectIsHydrating,
} from '@/store/slices/authSlice';
import {
  useClearAllConversationsMutation,
  useDeleteConversationMutation,
  useGetAiHealthQuery,
  useGetConversationDetailQuery,
  useGetConversationsQuery,
  useSendUnifiedChatMutation,
} from '@/services/aiApi';
import type {
  AIOrderCardData,
  HandoffInfo,
  ToolExecutionSummary,
} from '@/types/ai';
import type { ProductListItem } from '@/types/catalog';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ProductCard } from '@/components/catalog/ProductCard';
import { OrderCard } from '@/components/ai/OrderCard';
import { SupportHandoffCard } from '@/components/ai/SupportHandoffCard';
import { ToolExecutionIndicator } from '@/components/ai/ToolExecutionIndicator';

interface ChatMessageUI {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  tool_executions?: ToolExecutionSummary[];
  orders?: AIOrderCardData[];
  products?: Array<ProductListItem & { price?: number | null; in_stock?: boolean }>;
  handoff?: HandoffInfo | null;
}

interface AssistantChatPanelProps {
  variant?: 'page' | 'widget';
  onClose?: () => void;
}

const MIN_HISTORY_WIDTH = 210;
const MAX_HISTORY_WIDTH = 520;
const DEFAULT_HISTORY_WIDTH = 290;

const QUICK_TAGS: Array<{ emoji: string; label: string; prompt: string }> = [
  { emoji: '👋', label: 'What is YoShop AI?', prompt: 'Hello! What can you help me with?' },
  { emoji: '🛍️', label: 'Find products', prompt: 'Show me popular products in stock' },
  { emoji: '📦', label: 'Track order', prompt: 'Show me my latest orders and tracking info' },
  { emoji: '📋', label: 'Policies & FAQs', prompt: 'What is your return and shipping policy?' },
];

const BotMascotIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="16" cy="5.5" r="2" fill="currentColor" />
    <path d="M16 7.5V10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path
      d="M7 15.5C7 12.4624 9.46243 10 12.5 10H19.5C22.5376 10 25 12.4624 25 15.5V19C25 22.0376 22.5376 24.5 19.5 24.5H13.5L9.5 27.5V24.1C8.008 23.226 7 21.613 7 19.75V15.5Z"
      fill="currentColor"
    />
    <rect x="10.5" y="14" width="11" height="6.5" rx="3.25" fill="#5b0fb5" />
    <circle cx="13.75" cy="17.25" r="1.25" fill="#ffffff" />
    <circle cx="18.25" cy="17.25" r="1.25" fill="#ffffff" />
  </svg>
);

const formatBubbleTime = (iso?: string): string => {
  if (!iso) {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const formatShortDate = (iso?: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const formatFormalTopic = (rawTitle?: string | null): string => {
  const cleaned = (rawTitle || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Conversation';
  const lower = cleaned.toLowerCase().replace(/[?!.]+$/, '');

  if (lower === 'hi' || lower === 'hello' || lower === 'hey' || lower.includes('what can you help me with')) {
    return 'YoShop Assistant Overview';
  }
  if (lower.includes('latest order') || (lower.includes('track') && lower.includes('order'))) {
    return 'Order Tracking & Delivery Status';
  }
  if (lower.includes('return') && lower.includes('shipping')) {
    return 'Shipping & Return Policies';
  }

  const withoutPrefix = cleaned
    .replace(/^(hi|hello|hey|please|can you|could you|would you|show me|tell me|find me)\b[\s,:-]*/i, '')
    .replace(/[?!.,;:]+$/, '')
    .trim();
  const base = withoutPrefix || cleaned.replace(/[?!.,;:]+$/, '').trim() || 'New Conversation';
  return base.charAt(0).toUpperCase() + base.slice(1);
};

const normalizeAuthRoute = (href: string): string => {
  if (href === '/login') return '/login?redirect=/assistant';
  if (href === '/register') return '/register?redirect=/assistant';
  return href;
};

const renderFormattedInline = (text: string, isAssistant: boolean, lineKey: string): React.ReactNode => {
  const tokenRegex =
    /(\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|(?:^|\s)(\/(?:login|register|orders|products|assistant))\b)/g;
  const linkClass = isAssistant
    ? 'font-bold underline underline-offset-2 text-white hover:text-purple-100'
    : 'font-semibold underline underline-offset-2 text-[#6b0fc2] dark:text-brand-400 hover:opacity-80';

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    const start = match.index;
    if (start > lastIndex) {
      parts.push(text.slice(lastIndex, start));
    }

    if (match[2] !== undefined && match[3] !== undefined) {
      const label = match[2];
      const rawHref = match[3];
      if (rawHref.startsWith('/') && !rawHref.startsWith('//')) {
        parts.push(
          <Link key={`${lineKey}-lnk-${keyCounter++}`} to={normalizeAuthRoute(rawHref)} className={linkClass}>
            {label}
          </Link>
        );
      } else if (/^https?:\/\//i.test(rawHref)) {
        parts.push(
          <a
            key={`${lineKey}-ext-${keyCounter++}`}
            href={rawHref}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            {label}
          </a>
        );
      } else {
        parts.push(label);
      }
    } else if (match[4] !== undefined) {
      parts.push(
        <strong key={`${lineKey}-bld-${keyCounter++}`} className="font-bold">
          {match[4]}
        </strong>
      );
    } else if (match[5] !== undefined) {
      const fullMatch = match[0];
      const leadingSpace = fullMatch.slice(0, fullMatch.length - match[5].length);
      if (leadingSpace) {
        parts.push(leadingSpace);
      }
      parts.push(
        <Link key={`${lineKey}-rte-${keyCounter++}`} to={normalizeAuthRoute(match[5])} className={linkClass}>
          {match[5] === '/login'
            ? 'Sign in'
            : match[5] === '/register'
            ? 'Sign up'
            : match[5]}
        </Link>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
};

const renderChatContent = (content: string, isAssistant: boolean): React.ReactNode => {
  const lines = content.split('\n');
  if (lines.length === 1) {
    return renderFormattedInline(content, isAssistant, 'l0');
  }

  return (
    <div className="space-y-1.5">
      {lines.map((line, idx) => {
        const key = `l${idx}`;
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={key} className="h-1" />;
        }
        const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
        if (headingMatch) {
          return (
            <p key={key} className="font-bold tracking-tight pt-1">
              {renderFormattedInline(headingMatch[1], isAssistant, key)}
            </p>
          );
        }
        const bulletMatch = line.match(/^\s*[*-]\s+(.+)$/);
        if (bulletMatch) {
          return (
            <p key={key} className="pl-3 flex items-start gap-1.5">
              <span aria-hidden="true">•</span>
              <span>{renderFormattedInline(bulletMatch[1], isAssistant, key)}</span>
            </p>
          );
        }
        return <p key={key}>{renderFormattedInline(line, isAssistant, key)}</p>;
      })}
    </div>
  );
};

export const AssistantChatPanel: React.FC<AssistantChatPanelProps> = ({
  variant = 'page',
  onClose,
}) => {
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const isHydrating = useAppSelector(selectIsHydrating);
  const currentUser = useAppSelector(selectCurrentUser);
  const isSignedIn = isAuthenticated || Boolean(currentUser);

  const [input, setInput] = useState('');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageUI[]>([]);
  const [showTags, setShowTags] = useState(true);
  const [historyOpen, setHistoryOpen] = useState<boolean>(
    () => variant === 'page' && (typeof window === 'undefined' || window.innerWidth >= 768)
  );
  const [historyWidth, setHistoryWidth] = useState<number>(DEFAULT_HISTORY_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorHandoff, setErrorHandoff] = useState<HandoffInfo | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const messagesScrollRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ x: number; width: number } | null>(null);
  const lastSyncedConvRef = useRef<string | null>(null);

  const [sendUnifiedChat, { isLoading: isSending }] = useSendUnifiedChatMutation();
  const [deleteConversation] = useDeleteConversationMutation();
  const [clearAllConversations, { isLoading: isClearingAll }] = useClearAllConversationsMutation();
  const { data: aiHealth } = useGetAiHealthQuery();

  const { data: conversations = [], isFetching: isLoadingHistory } = useGetConversationsQuery(
    undefined,
    {
      skip: !isSignedIn,
    }
  );

  const {
    data: loadedConversation,
    isFetching: isLoadingConversation,
    isError: isConversationError,
    refetch: refetchConversation,
  } = useGetConversationDetailQuery(activeConversationId || '', {
    skip: !isSignedIn || !activeConversationId,
  });

  useEffect(() => {
    if (loadedConversation && loadedConversation.id === activeConversationId) {
      const lastMsgId =
        loadedConversation.messages[loadedConversation.messages.length - 1]?.id || '';
      const syncKey = `${loadedConversation.id}:${loadedConversation.messages.length}:${lastMsgId}`;
      if (lastSyncedConvRef.current === syncKey) {
        return;
      }
      lastSyncedConvRef.current = syncKey;

      const mapped: ChatMessageUI[] = loadedConversation.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.created_at,
        tool_executions: m.tool_executions,
        orders: m.structured_data?.orders,
        products: m.structured_data?.products,
        handoff: m.handoff,
      }));
      setMessages(mapped);
    }
  }, [loadedConversation, activeConversationId]);

  useEffect(() => {
    // Scroll ONLY inside the chat box when messages exist; never scroll window.
    if (messages.length === 0 && !isSending) return;
    const container = messagesScrollRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [messages.length, isSending]);

  useEffect(() => {
    if (!isResizing) return;

    const updateWidthFromX = (clientX: number) => {
      if (!dragStartRef.current || !Number.isFinite(clientX)) return;
      const delta = clientX - dragStartRef.current.x;
      const clamped = Math.min(
        MAX_HISTORY_WIDTH,
        Math.max(MIN_HISTORY_WIDTH, dragStartRef.current.width + delta)
      );
      setHistoryWidth(clamped);
    };

    const handleMouseMove = (event: MouseEvent) => updateWidthFromX(event.clientX);
    const handlePointerMove = (event: PointerEvent) => updateWidthFromX(event.clientX);
    const handleEnd = () => {
      setIsResizing(false);
      dragStartRef.current = null;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('pointerup', handleEnd);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('pointerup', handleEnd);
    };
  }, [isResizing]);

  const startResize = (clientX: number) => {
    if (!Number.isFinite(clientX)) return;
    dragStartRef.current = { x: clientX, width: historyWidth };
    setIsResizing(true);
  };

  const resetLocalChat = () => {
    lastSyncedConvRef.current = null;
    setActiveConversationId(null);
    setMessages([]);
    setErrorMessage(null);
    setErrorHandoff(null);
    setLastFailedPrompt(null);
  };

  const handleSelectConversation = (convId: string) => {
    lastSyncedConvRef.current = null;
    setErrorMessage(null);
    setErrorHandoff(null);
    setLastFailedPrompt(null);
    if (convId !== activeConversationId && loadedConversation?.id !== convId) {
      setMessages([]);
    }
    setActiveConversationId(convId);
    if (convId === activeConversationId && typeof refetchConversation === 'function') {
      void refetchConversation();
    }
    if (variant === 'widget') setHistoryOpen(false);
  };

  const handleDeleteConversation = async (convId: string) => {
    setErrorMessage(null);
    const wasActive = activeConversationId === convId;
    const prevMessages = messages;
    if (wasActive) {
      resetLocalChat();
    }
    try {
      await deleteConversation(convId).unwrap();
    } catch {
      if (wasActive) {
        setActiveConversationId(convId);
        setMessages(prevMessages);
      }
      setErrorMessage('Could not delete conversation history. Please try again.');
    }
  };

  const handleClearAllHistory = async () => {
    setErrorMessage(null);
    const prevConvId = activeConversationId;
    const prevMessages = messages;
    resetLocalChat();
    try {
      await clearAllConversations().unwrap();
    } catch {
      setActiveConversationId(prevConvId);
      setMessages(prevMessages);
      setErrorMessage('Could not clear conversation history. Please try again.');
    }
  };

  const handleSend = async (promptOverride?: string, options?: { isRetry?: boolean }) => {
    const text = (promptOverride ?? input).trim();
    if (!text || isSending) return;

    setErrorMessage(null);
    setErrorHandoff(null);
    setLastFailedPrompt(null);
    if (!promptOverride) setInput('');

    if (!options?.isRetry) {
      setMessages((prev) => [
        ...prev,
        {
          id: `user-${Date.now()}`,
          role: 'user',
          content: text,
          timestamp: new Date().toISOString(),
        },
      ]);
    }

    try {
      const res = await sendUnifiedChat({
        message: text,
        conversation_id: activeConversationId,
      }).unwrap();

      if (res.conversation_id) {
        setActiveConversationId(res.conversation_id);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: res.message_id || `ast-${Date.now()}`,
          role: 'assistant',
          content: res.message,
          timestamp: new Date().toISOString(),
          tool_executions: res.tool_executions,
          orders: res.orders,
          products: res.products,
          handoff: res.handoff,
        },
      ]);
    } catch (err: unknown) {
      const errObj = err as {
        data?: { detail?: string; message?: string; handoff?: HandoffInfo };
      };
      setErrorMessage(
        errObj?.data?.detail ||
          errObj?.data?.message ||
          'Something went wrong communicating with the assistant. Please retry.'
      );
      setErrorHandoff(errObj?.data?.handoff || null);
      setLastFailedPrompt(text);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSend();
  };

  const userInitial = currentUser?.full_name
    ? currentUser.full_name.trim()[0]?.toUpperCase() || 'U'
    : currentUser?.email
    ? currentUser.email[0]?.toUpperCase() || 'U'
    : 'U';

  const containerHeightClass =
    variant === 'widget'
      ? 'h-[540px] max-h-[80vh]'
      : 'min-h-[420px] h-[calc(100vh-9.5rem)] max-h-[780px]';

  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col font-sans antialiased ${
        isResizing ? 'select-none' : ''
      } ${containerHeightClass}`}
    >
      {/* Purple Gradient Header */}
      <header className="bg-gradient-to-r from-[#53009a] via-[#6b0fc2] to-[#7c1fe8] text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shrink-0 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-white flex-shrink-0">
            <BotMascotIcon className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold tracking-tight truncate">
                YoShop Assistant
              </h2>
              {aiHealth && !aiHealth.key_format_valid && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-300/30">
                  Key Check
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
              <span>Online</span>
            </div>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            aria-label="Toggle chat history"
            aria-expanded={historyOpen}
            title={historyOpen ? 'Hide history for full chat width' : 'Show chat history'}
            className={`h-8 px-2.5 rounded-full border border-white/30 flex items-center gap-1.5 text-xs font-semibold tracking-tight transition-colors ${
              historyOpen ? 'bg-white/25' : 'hover:bg-white/15'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{historyOpen ? 'Hide History' : 'History'}</span>
          </button>

          {activeConversationId && isSignedIn && (
            <button
              type="button"
              onClick={() => void handleDeleteConversation(activeConversationId)}
              aria-label="Delete current conversation"
              title="Delete current conversation"
              className="w-8 h-8 rounded-full border border-white/30 hover:bg-rose-500/80 flex items-center justify-center transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={resetLocalChat}
            aria-label="New conversation"
            title="Start new chat"
            className="w-8 h-8 rounded-full border border-white/30 hover:bg-white/15 flex items-center justify-center transition-colors"
          >
            {messages.length > 0 ? <RotateCcw className="w-3.5 h-3.5" /> : <Plus className="w-4 h-4" />}
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close assistant"
              title="Close"
              className="w-8 h-8 rounded-full border border-white/30 hover:bg-white/15 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main Split Container: Resizable History Panel + Unified Chat */}
      <div
        className={`flex-1 min-h-0 flex ${
          variant === 'page' ? 'flex-col md:flex-row' : 'flex-col'
        }`}
      >
        {/* History Panel */}
        {historyOpen && (
          <>
            <aside
              style={
                variant === 'page'
                  ? ({ '--history-w': `${historyWidth}px` } as React.CSSProperties)
                  : undefined
              }
              className={
                variant === 'page'
                  ? 'w-full md:w-[var(--history-w)] shrink-0 bg-slate-50/95 dark:bg-slate-900/95 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 flex flex-col max-h-56 md:max-h-none'
                  : 'bg-slate-50/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 flex flex-col max-h-56 shrink-0'
              }
              role="region"
              aria-label="Saved conversation history"
            >
              <div className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MessageSquare className="w-3.5 h-3.5 text-[#6b0fc2] dark:text-brand-400 shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate">
                    Chat History{isSignedIn ? ` (${conversations.length})` : ''}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isSignedIn && conversations.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleClearAllHistory()}
                      disabled={isClearingAll}
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{isClearingAll ? 'Deleting...' : 'Delete All History'}</span>
                    </button>
                  )}
                  {variant === 'page' && (
                    <button
                      type="button"
                      onClick={() => setHistoryOpen(false)}
                      aria-label="Collapse history panel"
                      title="Collapse history for full chat view"
                      className="hidden md:inline-flex p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                    >
                      <PanelLeftClose className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar p-2.5 space-y-1.5">
                {isHydrating ? (
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1.5 py-2">
                    Loading session history...
                  </p>
                ) : !isSignedIn ? (
                  <div className="rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 p-3 text-xs text-slate-600 dark:text-slate-300 space-y-2">
                    <p className="font-medium leading-relaxed">
                      Sign in or create an account to view, resume, and delete saved chat history.
                    </p>
                    <div className="flex items-center gap-3">
                      <Link
                        to="/login?redirect=/assistant"
                        className="inline-block font-bold text-[#6b0fc2] dark:text-brand-400 hover:underline"
                      >
                        Sign in
                      </Link>
                      <Link
                        to="/register?redirect=/assistant"
                        className="inline-block font-bold text-slate-700 dark:text-slate-200 hover:underline"
                      >
                        Sign up
                      </Link>
                    </div>
                  </div>
                ) : isLoadingHistory && conversations.length === 0 ? (
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1.5 py-2">
                    Loading conversations...
                  </p>
                ) : conversations.length === 0 ? (
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1.5 py-2 leading-relaxed">
                    No saved conversation history yet. Start chatting to save conversations!
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {conversations.map((conv) => {
                      const isActive = conv.id === activeConversationId;
                      const formattedTopic = formatFormalTopic(conv.title);
                      return (
                        <li
                          key={conv.id}
                          className={`group flex items-start justify-between gap-2 rounded-xl px-3 py-2.5 transition-colors ${
                            isActive
                              ? 'bg-brand-50 dark:bg-brand-950/60 border border-[#6b0fc2]/30 dark:border-brand-700'
                              : 'bg-white dark:bg-slate-800 hover:bg-slate-100/90 dark:hover:bg-slate-700/80 border border-slate-200/80 dark:border-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectConversation(conv.id)}
                            title={formattedTopic}
                            className="flex-1 text-left min-w-0 space-y-1"
                          >
                            <span
                              className={`block text-[13.5px] font-bold tracking-tight leading-snug line-clamp-2 break-words ${
                                isActive
                                  ? 'text-[#53009a] dark:text-brand-300'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {formattedTopic}
                            </span>
                            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                              {conv.message_count ?? 0} messages
                              {conv.updated_at ? ` · ${formatShortDate(conv.updated_at)}` : ''}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteConversation(conv.id)}
                            aria-label={`Delete conversation ${conv.title}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-950/50 transition-colors shrink-0"
                            title="Delete conversation"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </aside>

            {/* Draggable Desktop Resize Divider */}
            {variant === 'page' && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize chat history panel"
                aria-valuemin={MIN_HISTORY_WIDTH}
                aria-valuemax={MAX_HISTORY_WIDTH}
                aria-valuenow={historyWidth}
                title="Drag to resize history panel (double-click to toggle width)"
                onMouseDown={(e) => {
                  e.preventDefault();
                  startResize(e.clientX);
                }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  startResize(e.clientX);
                }}
                onDoubleClick={() =>
                  setHistoryWidth((w) => (w > 340 ? DEFAULT_HISTORY_WIDTH : 430))
                }
                className="hidden md:flex w-1.5 cursor-col-resize items-center justify-center bg-slate-100/80 dark:bg-slate-800/80 hover:bg-brand-200/70 dark:hover:bg-brand-800/70 active:bg-brand-400/70 transition-colors shrink-0"
              >
                <span className="w-0.5 h-10 rounded-full bg-slate-300 dark:bg-slate-600" />
              </div>
            )}
          </>
        )}

        {/* Chat Stream & Input Column */}
        <div className="flex-1 min-w-0 flex flex-col min-h-0">
          {/* Message Area */}
          <div
            ref={messagesScrollRef}
            className="flex-1 overflow-y-auto custom-scrollbar px-3 sm:px-6 py-4 sm:py-5 space-y-4 bg-slate-50/70 dark:bg-slate-900"
          >
            {activeConversationId &&
            isLoadingConversation &&
            (!loadedConversation || loadedConversation.id !== activeConversationId) ? (
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#6b0fc2] text-white flex items-center justify-center flex-shrink-0 shadow-2xs">
                  <BotMascotIcon className="w-5 h-5" />
                </div>
                <ToolExecutionIndicator isLoading loadingLabel="Loading saved conversation..." />
              </div>
            ) : activeConversationId &&
              isConversationError &&
              messages.length === 0 ? (
              <Alert type="error">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>Could not load messages for this conversation.</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (typeof refetchConversation === 'function') {
                        void refetchConversation();
                      }
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Retry
                  </Button>
                </div>
              </Alert>
            ) : messages.length === 0 ? (
              <div className="flex items-start gap-2.5 max-w-[90%]">
                <div className="w-8 h-8 rounded-full bg-[#6b0fc2] text-white flex items-center justify-center flex-shrink-0 mt-4 shadow-2xs">
                  <BotMascotIcon className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 ml-1 block">
                    {formatBubbleTime()}
                  </span>
                  {/* Purple LLM Welcome Bubble */}
                  <div className="rounded-2xl rounded-tl-xs bg-gradient-to-br from-[#6b0fc2] to-[#7c1fe8] text-white px-4 py-3 text-[14.5px] font-normal leading-[1.6] tracking-[-0.005em] shadow-sm">
                    Hi{currentUser?.full_name ? `, ${currentUser.full_name.split(' ')[0]}` : ''}! I&apos;m YoShop Assistant. Ask me to find products, track your orders, or explain store shipping and return policies.
                    {!isSignedIn && !isHydrating && (
                      <span className="block mt-2 text-xs text-purple-100">
                        <Link
                          to="/login?redirect=/assistant"
                          className="text-white font-bold underline hover:text-purple-50"
                        >
                          Sign in
                        </Link>{' '}
                        or{' '}
                        <Link
                          to="/register?redirect=/assistant"
                          className="text-white font-bold underline hover:text-purple-50"
                        >
                          Sign up
                        </Link>{' '}
                        anytime to track your personal orders or save chat history.
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                if (isUser) {
                  return (
                    <div key={msg.id} className="flex justify-end items-end gap-2">
                      <div className="max-w-[82%] min-w-0 space-y-1">
                        {/* White background + crisp black/dark text for User messages */}
                        <div className="rounded-2xl rounded-br-xs bg-white dark:bg-slate-950 text-slate-950 dark:text-white border border-slate-200 dark:border-slate-700 px-3.5 sm:px-4 py-2.5 text-[14.5px] font-medium leading-[1.6] tracking-[-0.005em] shadow-xs">
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        </div>
                        <div className="flex items-center justify-end gap-1 text-[10px] font-medium text-slate-400 pr-1">
                          <span>{formatBubbleTime(msg.timestamp)}</span>
                          <Check className="w-3 h-3 text-[#6b0fc2] dark:text-brand-400" />
                        </div>
                      </div>
                      <div
                        className="w-8 h-8 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center flex-shrink-0 mb-4 shadow-2xs border border-slate-200 dark:border-slate-700"
                        aria-hidden="true"
                      >
                        {userInitial}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#6b0fc2] text-white flex items-center justify-center flex-shrink-0 mt-4 shadow-2xs">
                      <BotMascotIcon className="w-5 h-5" />
                    </div>
                    <div className="max-w-[88%] sm:max-w-[84%] min-w-0 space-y-2">
                      <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 ml-1 block">
                        {formatBubbleTime(msg.timestamp)}
                      </span>
                      {/* Purple bubble with crisp white formal text for LLM messages */}
                      <div className="rounded-2xl rounded-tl-xs bg-gradient-to-br from-[#6b0fc2] to-[#7c1fe8] text-white px-3.5 sm:px-4 py-3 text-[14.5px] font-normal leading-[1.6] tracking-[-0.005em] shadow-sm whitespace-pre-wrap break-words">
                        {renderChatContent(msg.content, true)}
                      </div>

                      {!isSignedIn &&
                        !isHydrating &&
                        (msg.tool_executions?.some(
                          (exec) => exec.tool_name === 'order_authentication_check'
                        ) ||
                          /\/login|\/register|sign in|log in/i.test(msg.content)) && (
                          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-3 shadow-2xs flex flex-wrap items-center justify-between gap-2.5">
                            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                              Sign in or create an account to track orders and save chat history.
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <Link
                                to="/login?redirect=/assistant"
                                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#6b0fc2] hover:bg-[#53009a] text-white text-xs font-bold transition-colors"
                              >
                                Sign In
                              </Link>
                              <Link
                                to="/register?redirect=/assistant"
                                className="inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-bold transition-colors"
                              >
                                Sign Up
                              </Link>
                            </div>
                          </div>
                        )}

                      {msg.tool_executions &&
                        msg.tool_executions.some(
                          (exec) => exec.tool_name !== 'search_store_policies'
                        ) && (
                          <ToolExecutionIndicator
                            executions={msg.tool_executions.filter(
                              (exec) => exec.tool_name !== 'search_store_policies'
                            )}
                          />
                        )}

                      {msg.orders && msg.orders.length > 0 && (
                        <div className="space-y-2.5">
                          {msg.orders.map((order) => (
                            <OrderCard key={order.order_uuid || order.order_id} order={order} />
                          ))}
                        </div>
                      )}

                      {msg.products && msg.products.length > 0 && (
                        <div
                          className={`grid gap-2.5 ${
                            variant === 'widget'
                              ? 'grid-cols-1'
                              : historyOpen
                              ? 'grid-cols-1 lg:grid-cols-2'
                              : 'grid-cols-1 sm:grid-cols-2'
                          }`}
                        >
                          {msg.products.map((product) => (
                            <ProductCard key={product.id} product={product} />
                          ))}
                        </div>
                      )}

                      {msg.handoff?.required && <SupportHandoffCard handoff={msg.handoff} />}
                    </div>
                  </div>
                );
              })
            )}

            {isSending && (
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#6b0fc2] text-white flex items-center justify-center flex-shrink-0 shadow-2xs">
                  <BotMascotIcon className="w-5 h-5" />
                </div>
                <ToolExecutionIndicator isLoading loadingLabel="Thinking..." />
              </div>
            )}

            {errorMessage && (
              <div className="space-y-2">
                <Alert type="error">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>{errorMessage}</span>
                    <div className="flex items-center gap-2">
                      {lastFailedPrompt && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void handleSend(lastFailedPrompt, { isRetry: true })}
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Retry
                        </Button>
                      )}
                      {isSignedIn && (
                        <Link
                          to="/orders"
                          className="text-xs font-semibold underline text-brand-700 dark:text-brand-300"
                        >
                          View My Orders
                        </Link>
                      )}
                    </div>
                  </div>
                </Alert>
                {errorHandoff?.required && <SupportHandoffCard handoff={errorHandoff} />}
              </div>
            )}
          </div>

          {/* Footer Section: Show/Hide Quick Tags above rounded pill input */}
          <footer className="bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 px-3.5 sm:px-4 pt-2 pb-3.5 space-y-2 shrink-0">
            <div className="flex items-center justify-between gap-2">
              {showTags ? (
                <div className="flex flex-wrap items-center gap-1.5" aria-label="Quick suggestion tags">
                  {QUICK_TAGS.map((tag) => (
                    <button
                      key={tag.label}
                      type="button"
                      disabled={isSending}
                      onClick={() => void handleSend(tag.prompt)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 shadow-2xs text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#6b0fc2] hover:text-[#6b0fc2] dark:hover:text-brand-300 transition-colors disabled:opacity-50"
                    >
                      <span aria-hidden="true">{tag.emoji}</span>
                      <span>{tag.label}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <span className="text-[11px] font-medium text-slate-400">Suggestions hidden</span>
              )}

              <button
                type="button"
                onClick={() => setShowTags((prev) => !prev)}
                aria-label={showTags ? 'Hide quick tags' : 'Show quick tags'}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-full flex-shrink-0 transition-colors"
                title={showTags ? 'Hide quick suggestions' : 'Show quick suggestions'}
              >
                {showTags ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="bg-[#eceff4] dark:bg-slate-800 rounded-2xl px-3.5 py-2 flex items-center gap-2 focus-within:ring-2 focus-within:ring-[#6b0fc2]/50 transition-all"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isSending}
                placeholder="Type your message here..."
                aria-label="Assistant message input"
                className="flex-1 bg-transparent text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!input.trim() || isSending}
                aria-label="Send message"
                className="p-1.5 rounded-xl text-[#6b0fc2] dark:text-brand-400 hover:bg-white/80 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors flex-shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </footer>
        </div>
      </div>
    </div>
  );
};
