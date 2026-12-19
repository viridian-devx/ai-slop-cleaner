import React from 'react';
import { CheckCircle2, AlertTriangle, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'warning' | 'info';
}

export const Toast: React.FC<{ toast: ToastMessage | null }> = ({ toast }) => {
  if (!toast) return null;

  const Icon =
    toast.tone === 'warning'
      ? AlertTriangle
      : toast.tone === 'info'
        ? Info
        : CheckCircle2;

  const toneClass =
    toast.tone === 'warning'
      ? 'border-amber-500/40 bg-elevated text-amber-600 dark:text-amber-300'
      : toast.tone === 'info'
        ? 'border-sky-500/40 bg-elevated text-sky-600 dark:text-sky-300'
        : 'border-teal-500/40 bg-elevated text-teal-600 dark:text-teal-300';

  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 animate-fade-in">
      <div
        className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium shadow-modal backdrop-blur-md ${toneClass}`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="text-ink">{toast.text}</span>
      </div>
    </div>
  );
};
