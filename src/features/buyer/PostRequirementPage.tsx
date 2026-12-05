import React, { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { AppShell } from '../../app/AppShell';
import { getCropLabel } from '../../assets/cropAssets';
import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { CropSelector } from '../../components/CropSelector';
import { DateInput, PriceInput, QuantityInput } from '../../components/FormFields';
import { ErrorState } from '../../components/States';
import {
  computeOrderTotals,
  formatINR,
  formatRate,
  formatWeight,
  parseKgToGrams,
  parseRupeesToPaise,
} from '../../domain/money';
import type { CropCode, Listing, Requirement } from '../../domain/types';
import { services } from '../../services';
import { addDays } from '../../services/mock/seedData';

export function PostRequirementPage() {
  const { user, language, businessDate, notify } = useApp();
  const navigate = useNavigate();

  const [cropCode, setCropCode] = useState<CropCode>('onion');
  const [customName, setCustomName] = useState('');
  const [weightKg, setWeightKg] = useState('500');
  const [targetRate, setTargetRate] = useState('22');
  const [deliveryDate, setDeliveryDate] = useState(addDays(businessDate, 1));
  const [deliveryAddress, setDeliveryAddress] = useState(
    user?.locality ? `${user.name}, ${user.locality}` : 'Green Valley Society, Boring Road, Patna'
  );
  const [qualityNotes, setQualityNotes] = useState('Medium-large, dry, sorted');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [createdReq, setCreatedReq] = useState<Requirement | null>(null);
  const [matchingListings, setMatchingListings] = useState<Listing[]>([]);

  const parsedGrams = parseKgToGrams(weightKg) || 0;
  const parsedRatePaise = parseRupeesToPaise(targetRate) || 0;
  const targetBudgetPaise =
    parsedGrams > 0 && parsedRatePaise > 0
      ? computeOrderTotals({
          billableWeightG: parsedGrams,
          ratePaisePerKg: parsedRatePaise,
          serviceFeeBasisPoints: 0,
          deliveryFeePaise: 0,
        }).produceValuePaise
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError('');

    const errs: Record<string, string> = {};
    if (cropCode === 'other' && !customName.trim()) {
      errs.cropName = 'Enter produce name';
    }
    if (!parsedGrams || parsedGrams <= 0) errs.weightKg = 'Enter required quantity > 0 kg';
    if (!parsedRatePaise || parsedRatePaise <= 0) errs.targetRate = 'Enter target rate > ₹0/kg';
    if (!deliveryDate) errs.deliveryDate = 'Select required delivery date';
    if (!deliveryAddress.trim()) errs.deliveryAddress = 'Enter delivery address';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const req = await services.requirements.createRequirement({
        cropCode,
        cropName: cropCode === 'other' ? customName : cropCode,
        weightKg: Number(weightKg),
        targetRateRupeesPerKg: Number(targetRate),
        deliveryDate,
        deliveryAddress,
        qualityNotes,
      });
      const matches = await services.listings.listListings({ cropCode });
      setCreatedReq(req);
      setMatchingListings(matches);
      notify(
        'success',
        language === 'hi' ? 'आपकी मांग पोस्ट हो गई!' : 'Bulk requirement posted!'
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not post requirement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMakeOffer = async (listingId: string) => {
    const deal = await services.deals.createOrGetDeal({ listingId });
    navigate(`/deal/${deal.id}`);
  };

  if (createdReq) {
    return (
      <AppShell>
        <div className="mx-auto max-w-[680px] space-y-5">
          <div className="fg-card p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#15803D]">
              <CheckCircle2 className="h-7 w-7 shrink-0" aria-hidden="true" />
              <div>
                <h1 className="text-2xl font-bold text-[#18221B]">
                  {language === 'hi' ? 'मांग पोस्ट हो गई' : 'Requirement Posted'}
                </h1>
                <p className="text-sm text-[#66736A]">
                  {getCropLabel(createdReq.cropCode, createdReq.cropName, createdReq.cropNameHi, language)}{' '}
                  · {formatWeight(createdReq.requiredWeightG, language)} @{' '}
                  {formatRate(createdReq.targetRatePaisePerKg, language)}
                </p>
              </div>
            </div>

            {matchingListings.length > 0 && (
              <div className="rounded-[12px] border border-[#14532D]/25 bg-[#EAF5E9] p-4 space-y-3">
                <p className="text-sm font-bold text-[#14532D]">
                  {matchingListings.length} matching farmer listing(s) found:
                </p>
                {matchingListings.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-[8px] bg-white border border-[#DFE7DD] p-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="text-sm">
                      <div className="font-bold text-[#18221B]">
                        {m.farmerName} — {formatWeight(m.remainingWeightG, language)}{' '}
                        {getCropLabel(m.cropCode, m.cropName, m.cropNameHi, language)}
                      </div>
                      <div className="text-xs text-[#66736A]">
                        Asking {formatRate(m.ratePaisePerKg, language)} · {m.locality}
                      </div>
                    </div>
                    <PrimaryButton type="button" onClick={() => handleMakeOffer(m.id)}>
                      <span>{language === 'hi' ? 'प्रस्ताव दें' : 'Make Offer'}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </PrimaryButton>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <SecondaryButton type="button" fullWidth onClick={() => navigate('/buyer/requirements')}>
                {language === 'hi' ? 'मेरी मांग देखें' : 'View My Requirements'}
              </SecondaryButton>
              <SecondaryButton type="button" fullWidth onClick={() => navigate('/buyer/dashboard')}>
                {language === 'hi' ? 'डैशबोर्ड पर जाएं' : 'Back to Dashboard'}
              </SecondaryButton>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-[680px] space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#18221B]">
            {language === 'hi' ? 'नई थोक मांग पोस्ट करें' : 'Post Bulk Requirement'}
          </h1>
          <p className="text-sm text-[#66736A] mt-0.5">
            {language === 'hi'
              ? 'अपनी ज़रूरत की मात्रा, लक्ष्य भाव और डिलीवरी पता भरें।'
              : 'Specify produce quantity, target rate per kg, and Patna delivery details.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="fg-card p-5 sm:p-6 space-y-5">
          <CropSelector
            value={cropCode}
            customName={customName}
            onChange={setCropCode}
            onCustomNameChange={setCustomName}
            language={language}
            label={language === 'hi' ? '1. फसल चुनें' : '1. Produce Name'}
            error={fieldErrors.cropName}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <QuantityInput
              id="req-qty"
              label={language === 'hi' ? '2. आवश्यक मात्रा (किलो)' : '2. Required Quantity (kg)'}
              value={weightKg}
              onChange={setWeightKg}
              language={language}
              error={fieldErrors.weightKg}
            />
            <PriceInput
              id="req-rate"
              label={language === 'hi' ? '3. लक्ष्य भाव (₹/किलो)' : '3. Target Price (₹/kg)'}
              value={targetRate}
              onChange={setTargetRate}
              language={language}
              error={fieldErrors.targetRate}
            />
          </div>

          <DateInput
            id="req-date"
            label={language === 'hi' ? '4. डिलीवरी की तारीख' : '4. Required Delivery Date'}
            value={deliveryDate}
            onChange={setDeliveryDate}
            businessDate={businessDate}
            language={language}
            error={fieldErrors.deliveryDate}
          />

          <div>
            <label
              htmlFor="req-address"
              className="block text-sm font-semibold text-[#18221B] mb-1.5"
            >
              {language === 'hi' ? '5. डिलीवरी पता' : '5. Delivery Address'}
            </label>
            <input
              id="req-address"
              type="text"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              className="w-full min-h-[48px] rounded-[8px] border border-[#DFE7DD] bg-white px-3.5 py-2 text-base text-[#18221B]"
            />
            {fieldErrors.deliveryAddress && (
              <p className="mt-1 text-sm text-[#B91C1C]">{fieldErrors.deliveryAddress}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="req-quality"
              className="block text-sm font-semibold text-[#18221B] mb-1.5"
            >
              {language === 'hi' ? '6. गुणवत्ता अपेक्षा (वैकल्पिक)' : '6. Quality Expectations (Optional)'}
            </label>
            <input
              id="req-quality"
              type="text"
              value={qualityNotes}
              onChange={(e) => setQualityNotes(e.target.value)}
              className="w-full min-h-[48px] rounded-[8px] border border-[#DFE7DD] bg-white px-3.5 py-2 text-base text-[#18221B]"
            />
          </div>

          <div className="rounded-[12px] border border-[#14532D]/25 bg-[#EAF5E9] p-4 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#18221B]">
                {language === 'hi' ? 'अनुमानित लक्ष्य फसल बजट' : 'Estimated Target Produce Budget'}
              </span>
              <span className="text-xl font-bold text-[#14532D] tabular-nums">
                {parsedGrams > 0 && parsedRatePaise > 0
                  ? `${formatWeight(parsedGrams, language)} × ${formatINR(parsedRatePaise)} = ${formatINR(targetBudgetPaise)}`
                  : '₹0'}
              </span>
            </div>
            <p className="text-xs text-[#66736A]">
              {language === 'hi'
                ? 'नोट: हब से डिलीवरी शुल्क और प्लेटफ़ॉर्म सेवा शुल्क ऑर्डर पुष्टि के समय अलग से दिखाए जाते हैं।'
                : 'Delivery from FarmGate Hub and platform fulfilment service charges are quoted separately upon order confirmation.'}
            </p>
          </div>

          {submitError && <ErrorState message={submitError} language={language} />}

          <PrimaryButton type="submit" fullWidth loading={submitting}>
            {language === 'hi' ? 'मांग पोस्ट करें' : 'Post Requirement'}
          </PrimaryButton>
        </form>
      </div>
    </AppShell>
  );
}
