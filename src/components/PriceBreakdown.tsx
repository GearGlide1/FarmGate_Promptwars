import { useState } from 'react';
import { Info } from 'lucide-react';
import {
  computeEffectiveDeliveredRatePaisePerKg,
  computeFarmerEstimatedNetPaise,
  DEMO_BENCHMARK_RATE_PAISE_PER_KG,
  formatINR,
  formatRate,
  formatWeight,
  roundHalfUp,
} from '../domain/money';
import type { Language } from '../domain/types';

interface PriceBreakdownProps {
  roleView: 'farmer' | 'buyer' | 'hub';
  language: Language;
  weightG: number;
  ratePaisePerKg: number;
  produceValuePaise: number;
  serviceFeePaise: number;
  serviceFeeBasisPoints: number;
  deliveryFeePaise: number;
  buyerTotalPaise: number;
  farmerTransportExpensePaise?: number;
  onUpdateTransportExpense?: (rupees: number) => Promise<void> | void;
  editableTransport?: boolean;
}

export function PriceBreakdown({
  roleView,
  language,
  weightG,
  ratePaisePerKg,
  produceValuePaise,
  serviceFeePaise,
  serviceFeeBasisPoints,
  deliveryFeePaise,
  buyerTotalPaise,
  farmerTransportExpensePaise = 0,
  onUpdateTransportExpense,
  editableTransport = false,
}: PriceBreakdownProps) {
  const [expenseInput, setExpenseInput] = useState(
    String(Math.round(farmerTransportExpensePaise / 100))
  );
  const [savingExpense, setSavingExpense] = useState(false);

  const effectiveDeliveredPaise = computeEffectiveDeliveredRatePaisePerKg(
    buyerTotalPaise,
    weightG
  );
  const benchmarkTotalPaise = roundHalfUp(
    weightG * DEMO_BENCHMARK_RATE_PAISE_PER_KG,
    1000
  );
  const savingsPaise = benchmarkTotalPaise - buyerTotalPaise;
  const savingsPct =
    benchmarkTotalPaise > 0
      ? ((savingsPaise / benchmarkTotalPaise) * 100).toFixed(1)
      : '0.0';

  const parsedInputRupees = Number(expenseInput);
  const activeExpensePaise =
    editableTransport && Number.isFinite(parsedInputRupees) && parsedInputRupees >= 0
      ? Math.round(parsedInputRupees * 100)
      : farmerTransportExpensePaise;
  const farmerNetPaise = computeFarmerEstimatedNetPaise(
    produceValuePaise,
    activeExpensePaise
  );

  const handleSaveExpense = async () => {
    if (!onUpdateTransportExpense) return;
    if (!Number.isFinite(parsedInputRupees) || parsedInputRupees < 0) return;
    setSavingExpense(true);
    try {
      await onUpdateTransportExpense(parsedInputRupees);
    } finally {
      setSavingExpense(false);
    }
  };

  if (roleView === 'farmer') {
    return (
      <div className="space-y-4">
        <div className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#66736A]">
              {language === 'hi' ? 'स्वीकृत मात्रा' : 'Billable weight'}
            </span>
            <span className="font-semibold text-[#18221B] tabular-nums">
              {formatWeight(weightG, language)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#66736A]">
              {language === 'hi' ? 'तय भाव (प्रति किलो)' : 'Agreed rate (per kg)'}
            </span>
            <span className="font-semibold text-[#18221B] tabular-nums">
              {formatRate(ratePaisePerKg, language)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-[#DFE7DD] pt-2.5">
            <span className="font-semibold text-[#18221B]">
              {language === 'hi' ? 'कुल फसल मूल्य (सकल भुगतान)' : 'Gross produce payment'}
            </span>
            <span className="text-lg font-bold text-[#14532D] tabular-nums">
              {formatINR(produceValuePaise)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 text-xs text-[#66736A]">
            <span>
              {language === 'hi'
                ? 'प्लेटफ़ॉर्म सेवा शुल्क (किसान से कटौती नहीं)'
                : 'Platform service fee (charged to buyer, ₹0 deducted from farmer)'}
            </span>
            <span className="tabular-nums">₹0</span>
          </div>
        </div>

        <div className="rounded-[10px] border border-[#DFE7DD] bg-[#F8FAF7] p-3.5 space-y-2.5">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="farmer-transport-input"
              className="text-sm font-semibold text-[#18221B]"
            >
              {language === 'hi'
                ? 'खेत से Hub तक आपका अनुमानित खर्च (₹)'
                : 'Your farm-to-hub transport estimate (₹)'}
            </label>
            {editableTransport ? (
              <div className="flex gap-2">
                <input
                  id="farmer-transport-input"
                  type="number"
                  min="0"
                  step="1"
                  value={expenseInput}
                  onChange={(e) => setExpenseInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-[8px] border border-[#DFE7DD] bg-white px-3 py-2 text-base text-[#18221B] tabular-nums"
                />
                {onUpdateTransportExpense && (
                  <button
                    type="button"
                    onClick={handleSaveExpense}
                    disabled={savingExpense}
                    className="min-h-[44px] px-4 rounded-[8px] bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {savingExpense
                      ? language === 'hi'
                        ? 'सहेज रहे...'
                        : 'Saving...'
                      : language === 'hi'
                        ? 'अपडेट करें'
                        : 'Save'}
                  </button>
                )}
              </div>
            ) : (
              <div className="text-sm font-semibold text-[#18221B] tabular-nums">
                {formatINR(activeExpensePaise)}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-[#DFE7DD] pt-2.5">
            <span className="font-bold text-[#18221B]">
              {language === 'hi'
                ? 'अनुमानित शुद्ध आय (Estimated Net)'
                : 'Estimated net proceeds'}
            </span>
            <span className="text-xl font-bold text-[#14532D] tabular-nums">
              {formatINR(farmerNetPaise)}
            </span>
          </div>
          <p className="text-xs text-[#66736A]">
            {language === 'hi'
              ? 'नोट: खेत से FarmGate Hub तक फसल लाने का खर्च किसान का निजी अनुमान है।'
              : 'Note: Farm-to-hub transport is arranged by the farmer and is a private estimate.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2.5 text-sm">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#66736A]">
            {language === 'hi' ? 'मात्रा व तय भाव' : 'Quantity & agreed rate'}
          </span>
          <span className="font-semibold text-[#18221B] tabular-nums">
            {formatWeight(weightG, language)} × {formatRate(ratePaisePerKg, language)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#66736A]">
            {language === 'hi' ? 'फसल मूल्य' : 'Produce value'}
          </span>
          <span className="font-semibold text-[#18221B] tabular-nums">
            {formatINR(produceValuePaise)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#66736A]">
            {language === 'hi'
              ? `FarmGate सेवा शुल्क (${(serviceFeeBasisPoints / 100).toFixed(0)}%)`
              : `FarmGate fulfilment service fee (${(serviceFeeBasisPoints / 100).toFixed(0)}%)`}
          </span>
          <span className="font-semibold text-[#18221B] tabular-nums">
            {formatINR(serviceFeePaise)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#66736A]">
            {language === 'hi' ? 'हब से खरीदार डिलीवरी शुल्क' : 'Hub-to-buyer delivery fee'}
          </span>
          <span className="font-semibold text-[#18221B] tabular-nums">
            {formatINR(deliveryFeePaise)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-[#DFE7DD] pt-3">
          <span className="text-base font-bold text-[#18221B]">
            {language === 'hi' ? 'कुल खरीदार देय राशि' : 'Total buyer payable'}
          </span>
          <span className="text-2xl font-bold text-[#14532D] tabular-nums">
            {formatINR(buyerTotalPaise)}
          </span>
        </div>
        {effectiveDeliveredPaise !== null && (
          <div className="flex items-center justify-between gap-4 text-xs text-[#66736A]">
            <span>
              {language === 'hi' ? 'प्रभावी डिलीवर दर' : 'Effective delivered price'}
            </span>
            <span className="font-semibold text-[#18221B] tabular-nums">
              {formatINR(effectiveDeliveredPaise, true)} / {language === 'hi' ? 'किलो' : 'kg'}
            </span>
          </div>
        )}
      </div>

      {roleView === 'buyer' && savingsPaise > 0 && (
        <div className="rounded-[10px] border border-[#DFE7DD] bg-[#EAF5E9] p-3 text-xs text-[#18221B]">
          <div className="flex items-start gap-2">
            <Info className="h-4 w-4 text-[#14532D] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {language === 'hi'
                  ? `उदाहरण तुलना (Demo assumption: ₹30.00 / किलो): ${formatINR(savingsPaise)} (${savingsPct}%) की अनुमानित बचत`
                  : `Illustrative benchmark (Demo assumption: ₹30.00 / kg): ${formatINR(savingsPaise)} (${savingsPct}%) estimated difference`}
              </p>
              <p className="text-[#66736A] mt-0.5">
                {language === 'hi'
                  ? 'यह केवल डेमो तुलना है, सत्यापित बाज़ार भाव नहीं।'
                  : 'Illustrative demo assumption only — not a verified market price claim.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
