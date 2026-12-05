import { CheckCircle2, Clock3 } from 'lucide-react';
import { AccessibleDialog } from './AccessibleDialog';
import { PrimaryButton, SecondaryButton } from './Buttons';

export interface TransactionFeedbackItem {
  label: string;
  value: string;
}

export interface TransactionFeedback {
  status: 'success' | 'pending';
  title: string;
  message: string;
  details?: TransactionFeedbackItem[];
  primaryLabel?: string;
  secondaryLabel?: string;
  onPrimary?: () => void;
}

interface TransactionFeedbackDialogProps {
  feedback: TransactionFeedback | null;
  language: 'hi' | 'en';
  onClose: () => void;
}

export function TransactionFeedbackDialog({
  feedback,
  language,
  onClose,
}: TransactionFeedbackDialogProps) {
  const StatusIcon = feedback?.status === 'pending' ? Clock3 : CheckCircle2;

  const handlePrimary = () => {
    if (!feedback) return;
    onClose();
    feedback.onPrimary?.();
  };

  return (
    <AccessibleDialog
      open={Boolean(feedback)}
      onClose={onClose}
      title={feedback?.title || ''}
      closeLabel={language === 'hi' ? 'संवाद बंद करें' : 'Close dialog'}
    >
      {feedback && <div className="space-y-5">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EAF5E9] text-[#15803D]">
            <StatusIcon className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="pt-1 text-base text-[#18221B]">{feedback.message}</p>
        </div>

        {feedback.details && feedback.details.length > 0 && (
          <dl className="space-y-2 rounded-[10px] border border-[#DFE7DD] bg-[#F8FAF7] p-4 text-sm">
            {feedback.details.map((item) => (
              <div key={item.label} className="flex items-start justify-between gap-4">
                <dt className="text-[#66736A]">{item.label}</dt>
                <dd className="text-right font-semibold text-[#18221B]">{item.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {feedback.secondaryLabel && (
            <SecondaryButton type="button" onClick={onClose}>
              {feedback.secondaryLabel}
            </SecondaryButton>
          )}
          {feedback.primaryLabel && (
            <PrimaryButton type="button" onClick={handlePrimary}>
              {feedback.primaryLabel}
            </PrimaryButton>
          )}
        </div>
      </div>}
    </AccessibleDialog>
  );
}
