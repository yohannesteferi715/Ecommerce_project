import React, { useLayoutEffect } from 'react';
import { AssistantChatPanel } from '@/components/ai/AssistantChatPanel';

export const AIAssistantPage: React.FC = () => {
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    if (document.documentElement) {
      document.documentElement.scrollTop = 0;
    }
    if (document.body) {
      document.body.scrollTop = 0;
    }
  }, []);

  return (
    <div className="max-w-6xl mx-auto">
      <AssistantChatPanel variant="page" />
    </div>
  );
};
