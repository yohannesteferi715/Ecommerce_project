import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { AssistantChatPanel } from './AssistantChatPanel';

export const FloatingAssistantWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();

  // Hide floating widget on the dedicated /assistant page to prevent duplicate panels
  if (location.pathname.startsWith('/assistant')) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40">
      {isOpen ? (
        <div className="w-[calc(100vw-2rem)] sm:w-[400px] animate-fadeIn">
          <AssistantChatPanel variant="widget" onClose={() => setIsOpen(false)} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open YoShop AI Assistant"
          className="w-14 h-14 rounded-full bg-gradient-to-br from-[#58009e] to-[#7c1fe8] text-white shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center focus:outline-none focus:ring-4 focus:ring-brand-500/40"
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      )}
    </div>
  );
};
