import { Check, CircleDot } from 'lucide-react';
import { getStageIndex, ORDER_STAGES } from '../domain/orderLifecycle';
import type { Language, OrderStage } from '../domain/types';

export function CompactMilestoneBar({
  stage,
  language,
}: {
  stage: OrderStage;
  language: Language;
}) {
  const idx = getStageIndex(stage);
  const milestones = [
    {
      labelHi: 'ऑर्डर पक्का',
      labelEn: 'Confirmed',
      done: idx >= 0,
      active: idx === 0 || idx === 1,
    },
    {
      labelHi: 'हब पर पहुँचा',
      labelEn: 'At Hub',
      done: idx >= 2,
      active: idx >= 2 && idx <= 4,
    },
    {
      labelHi: 'डिलीवरी',
      labelEn: 'Delivery',
      done: idx >= 5,
      active: idx === 5 || idx === 6,
    },
    {
      labelHi: 'भुगतान',
      labelEn: 'Settled',
      done: idx >= 7,
      active: idx === 7,
    },
  ];

  return (
    <div className="grid grid-cols-4 gap-1.5 pt-2">
      {milestones.map((m, i) => (
        <div key={i} className="flex flex-col items-center text-center">
          <div
            className={`flex h-6 w-6 items-center justify-center rounded-full border text-xs font-bold ${
              m.done
                ? 'bg-[#15803D] border-[#15803D] text-white'
                : 'bg-white border-[#DFE7DD] text-[#66736A]'
            }`}
          >
            {m.done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : i + 1}
          </div>
          <span
            className={`mt-1 text-[11px] leading-tight font-medium ${
              m.active ? 'text-[#14532D] font-bold' : 'text-[#66736A]'
            }`}
          >
            {language === 'hi' ? m.labelHi : m.labelEn}
          </span>
        </div>
      ))}
    </div>
  );
}

export function OrderProgressTimeline({
  stage,
  language,
}: {
  stage: OrderStage;
  language: Language;
}) {
  const currentIdx = getStageIndex(stage);

  return (
    <ol className="space-y-3" aria-label="Order progress timeline">
      {ORDER_STAGES.map((s, idx) => {
        const isDone = idx <= currentIdx;
        const isCurrent = idx === currentIdx;
        return (
          <li key={s.code} className="flex items-start gap-3">
            <div className="flex flex-col items-center">
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold shrink-0 ${
                  isCurrent
                    ? 'bg-[#14532D] border-[#14532D] text-white'
                    : isDone
                      ? 'bg-[#EAF5E9] border-[#15803D] text-[#15803D]'
                      : 'bg-white border-[#DFE7DD] text-[#66736A]'
                }`}
              >
                {isDone ? (
                  isCurrent ? (
                    <CircleDot className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  )
                ) : (
                  s.stepNumber
                )}
              </div>
              {idx < ORDER_STAGES.length - 1 && (
                <div
                  className={`w-0.5 h-5 mt-1 ${
                    idx < currentIdx ? 'bg-[#15803D]' : 'bg-[#DFE7DD]'
                  }`}
                />
              )}
            </div>
            <div className="pt-0.5">
              <p
                className={`text-sm font-semibold ${
                  isCurrent
                    ? 'text-[#14532D]'
                    : isDone
                      ? 'text-[#18221B]'
                      : 'text-[#66736A]'
                }`}
              >
                {language === 'hi' ? s.labelHi : s.labelEn}
              </p>
              <p className="text-xs text-[#66736A]">
                {language === 'hi' ? s.labelEn : s.labelHi}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
