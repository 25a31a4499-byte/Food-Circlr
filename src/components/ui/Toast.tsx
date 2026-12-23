import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  title: string;
  message?: string;
  tone: 'success' | 'error' | 'info';
}

export function ToastStack({
  items,
  onDismiss,
}: {
  items: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div className="fixed bottom-5 left-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {items.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto bg-white border border-[#E2E8E3] rounded-xl shadow-[0_12px_32px_rgba(18,61,44,0.12)] p-3.5 flex items-start gap-3 transition-all"
        >
          {toast.tone === 'success' && (
            <CheckCircle2 className="w-4.5 h-4.5 text-[#16865B] shrink-0 mt-0.5" />
          )}
          {toast.tone === 'error' && (
            <AlertCircle className="w-4.5 h-4.5 text-red-600 shrink-0 mt-0.5" />
          )}
          {toast.tone === 'info' && (
            <Info className="w-4.5 h-4.5 text-[#F49A43] shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-[#123D2C] leading-snug">{toast.title}</p>
            {toast.message && (
              <p className="text-xs text-[#55635A] mt-0.5 leading-relaxed">{toast.message}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="text-[#55635A] hover:text-[#123D2C] p-0.5 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
