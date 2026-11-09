"use client";

import { Loader2, AlertTriangle, Check, X } from "lucide-react";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "info";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  variant = "warning",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  const variants = {
    danger: {
      icon: AlertTriangle,
      iconColor: "text-[#C67B5C]",
      iconBg: "bg-[#C67B5C]/10",
      buttonBg: "bg-[#C67B5C] hover:bg-[#B36A4D]",
    },
    warning: {
      icon: AlertTriangle,
      iconColor: "text-[#B69A67]",
      iconBg: "bg-[#B69A67]/10",
      buttonBg: "bg-[#B69A67] hover:bg-[#A88A5A]",
    },
    info: {
      icon: Check,
      iconColor: "text-[#7D8F6B]",
      iconBg: "bg-[#7D8F6B]/10",
      buttonBg: "bg-[#7D8F6B] hover:bg-[#6c7d5c]",
    },
  };

  const v = variants[variant];
  const Icon = v.icon;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#292725]/50 backdrop-blur-sm p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-[#E8DFD3] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start gap-4 mb-4">
            <div
              className={`w-12 h-12 rounded-full ${v.iconBg} flex items-center justify-center shrink-0`}
            >
              <Icon className={`w-6 h-6 ${v.iconColor}`} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-[family-name:var(--font-playfair)] text-xl text-[#292725]">
                {title}
              </h3>
              <p className="text-sm text-[#82786E] mt-1.5 leading-relaxed">
                {message}
              </p>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="flex-1 h-11 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] transition-colors disabled:opacity-50"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              className={`flex-1 h-11 rounded-lg ${v.buttonBg} text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2`}
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
