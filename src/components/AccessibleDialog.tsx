import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { PrimaryButton, SecondaryButton } from './Buttons';

interface AccessibleDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  closeLabel?: string;
}

export function AccessibleDialog({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-md',
  closeLabel = 'Close dialog',
}: AccessibleDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!wasOpenRef.current) {
        lastFocusedRef.current = document.activeElement as HTMLElement | null;
      }
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }
      wasOpenRef.current = true;
    } else if (wasOpenRef.current) {
      if (dialog.open && typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
      wasOpenRef.current = false;
      lastFocusedRef.current?.focus();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className={`m-auto w-[calc(100%-24px)] ${maxWidthClass} rounded-[16px] border border-[#DFE7DD] bg-white p-0 text-[#18221B] shadow-[0_12px_32px_rgba(24,34,27,0.16)] backdrop:bg-[#18221B]/45`}
    >
      <div className="flex items-center justify-between border-b border-[#DFE7DD] px-5 py-4">
        <h2 id={titleId} className="text-lg font-bold text-[#18221B]">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-[#66736A] hover:bg-[#F8FAF7] hover:text-[#18221B] cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}

interface ConfirmationDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  loading?: boolean;
}

export function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  loading = false,
}: ConfirmationDialogProps) {
  return (
    <AccessibleDialog open={open} onClose={onClose} title={title}>
      <p className="text-base text-[#18221B] mb-6">{description}</p>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
        <SecondaryButton type="button" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </SecondaryButton>
        <PrimaryButton type="button" onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </PrimaryButton>
      </div>
    </AccessibleDialog>
  );
}
