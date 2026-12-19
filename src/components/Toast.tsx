import React from 'react';
import { Check, Info, AlertCircle } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'warning' | 'info';
}

export const Toast: React.FC<{ toast: ToastMessage | null }> = ({ toast }) => {
  if (!toast) return null;
  const Icon =
    toast.tone === 'warning' ? AlertCircle : toast.tone === 'info' ? Info : Check;
  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 animate-fade-in">
      <div className="flex items-center gap-2 rounded-full border border-line-strong bg-ink px-4 py-2 text-[12px] font-medium text-canvas shadow-modal">
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span>{toast.text}</span>
      </div>
    </div>
  );
};
