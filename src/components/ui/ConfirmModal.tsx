import { X } from 'lucide-react';

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  busy = false,
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#0D2B1F]/40 backdrop-blur-[2px]">
      <div className="bg-white rounded-2xl border border-[#E2E8E3] shadow-[0_24px_60px_rgba(18,61,44,0.2)] w-full max-w-md overflow-hidden">
        <div className="px-6 pt-5 pb-4 flex items-start justify-between gap-4 border-b border-[#E2E8E3]">
          <div>
            <h3 className="text-lg font-semibold text-[#123D2C]">{title}</h3>
            <p className="text-sm text-[#55635A] mt-1">{description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-[#55635A] hover:text-[#123D2C] p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children && <div className="px-6 py-4">{children}</div>}
        <div className="px-6 py-4 bg-[#F8FAF7] border-t border-[#E2E8E3] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-4 py-2 text-sm font-medium text-[#202923] bg-white border border-[#E2E8E3] rounded-lg hover:bg-[#F1F5F2] transition-colors whitespace-nowrap shrink-0"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#123D2C] rounded-lg hover:bg-[#16865B] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
