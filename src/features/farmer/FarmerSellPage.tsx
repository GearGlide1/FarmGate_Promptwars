import React, { useState } from 'react';
import { ArrowRight, Camera, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { AppShell } from '../../app/AppShell';
import { getCropLabel } from '../../assets/cropAssets';
import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { CropSelector } from '../../components/CropSelector';
import { DateInput, PriceInput, QuantityInput } from '../../components/FormFields';
import { ErrorState } from '../../components/States';
import { VoiceRecorder } from '../../components/VoiceRecorder';
import { computeOrderTotals, formatINR, formatRate, formatWeight, parseKgToGrams, parseRupeesToPaise } from '../../domain/money';
import type { CropCode, Listing, ListingDraft } from '../../domain/types';
import { services } from '../../services';
import { addDays } from '../../services/mock/seedData';

export function FarmerSellPage() {
  const { language, businessDate, notify } = useApp();
  const navigate = useNavigate();

  const [cropCode, setCropCode] = useState<CropCode>('onion');
  const [customCropName, setCustomCropName] = useState('');
  const [quantityKg, setQuantityKg] = useState('500');
  const [pricePerKg, setPricePerKg] = useState('23');
  const [availableDate, setAvailableDate] = useState(addDays(businessDate, 1));
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(undefined);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdListing, setCreatedListing] = useState<Listing | null>(null);

  const parsedGrams = parseKgToGrams(quantityKg) || 0;
  const parsedRatePaise = parseRupeesToPaise(pricePerKg) || 0;
  const liveGrossPaise =
    parsedGrams > 0 && parsedRatePaise > 0
      ? computeOrderTotals({
          billableWeightG: parsedGrams,
          ratePaisePerKg: parsedRatePaise,
          serviceFeeBasisPoints: 0,
          deliveryFeePaise: 0,
        }).produceValuePaise
      : 0;

  const handleApplyVoiceDraft = (draft: ListingDraft) => {
    if (draft.cropCode) setCropCode(draft.cropCode);
    if (draft.cropName && draft.cropCode === 'other') setCustomCropName(draft.cropName);
    if (draft.quantityKg !== null) setQuantityKg(String(draft.quantityKg));
    if (draft.pricePerKg !== null) setPricePerKg(String(draft.pricePerKg));
    if (draft.availableDate) setAvailableDate(draft.availableDate);
    setFieldErrors({});
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await services.media.uploadProducePhoto(file);
      setPhotoPreview(url);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Photo upload failed.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError('');

    const nextErrors: Record<string, string> = {};
    if (cropCode === 'other' && !customCropName.trim()) {
      nextErrors.cropName = language === 'hi' ? 'फसल का नाम लिखें' : 'Enter crop name';
    }
    if (!parsedGrams || parsedGrams <= 0) {
      nextErrors.weightKg = language === 'hi' ? 'सही मात्रा (0 से अधिक किलो) लिखें' : 'Enter quantity > 0 kg';
    }
    if (!parsedRatePaise || parsedRatePaise <= 0) {
      nextErrors.rateRupeesPerKg = language === 'hi' ? 'सही भाव (₹0 से अधिक) लिखें' : 'Enter rate > ₹0/kg';
    }
    if (!availableDate) {
      nextErrors.availableDate = language === 'hi' ? 'तारीख चुनें' : 'Select date';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const listing = await services.listings.createListing({
        cropCode,
        cropName: cropCode === 'other' ? customCropName : cropCode,
        weightKg: Number(quantityKg),
        rateRupeesPerKg: Number(pricePerKg),
        availableDate,
        photoUrl: photoPreview,
      });
      setCreatedListing(listing);
      notify(
        'success',
        language === 'hi' ? 'आपकी फसल सफलतापूर्वक लिस्ट हो गई!' : 'Your produce listing is live!'
      );
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Could not save listing. Your inputs are preserved.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (createdListing) {
    return (
      <AppShell>
        <div className="mx-auto max-w-[680px]">
          <div className="fg-card p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-3 text-[#15803D]">
              <CheckCircle2 className="h-8 w-8 shrink-0" aria-hidden="true" />
              <div>
                <h1 className="text-2xl font-bold text-[#18221B]">
                  {language === 'hi' ? 'फसल सफलतापूर्वक लिस्ट हो गई' : 'Produce Listed Successfully'}
                </h1>
                <p className="text-sm text-[#66736A]">
                  {language === 'hi'
                    ? 'खरीदार अब बाज़ार में आपकी फसल देख सकते हैं।'
                    : 'Buyers in Patna can now view your listing and send offers.'}
                </p>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#DFE7DD] bg-[#F8FAF7] p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#66736A]">{language === 'hi' ? 'फसल' : 'Produce'}</span>
                <span className="font-bold text-[#18221B]">
                  {getCropLabel(createdListing.cropCode, createdListing.cropName, createdListing.cropNameHi, language)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#66736A]">{language === 'hi' ? 'मात्रा' : 'Quantity'}</span>
                <span className="font-semibold text-[#18221B] tabular-nums">
                  {formatWeight(createdListing.offeredWeightG, language)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#66736A]">{language === 'hi' ? 'आपका भाव' : 'Asking rate'}</span>
                <span className="font-bold text-[#14532D] tabular-nums">
                  {formatRate(createdListing.ratePaisePerKg, language)}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <PrimaryButton type="button" fullWidth onClick={() => navigate('/marketplace')}>
                <span>{language === 'hi' ? 'बाज़ार में मांग देखें' : 'View Buyer Demand'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </PrimaryButton>
              <SecondaryButton type="button" fullWidth onClick={() => navigate('/farmer/listings')}>
                {language === 'hi' ? 'मेरी फसलें देखें' : 'My Produce Listings'}
              </SecondaryButton>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-[720px] space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#18221B]">
            {language === 'hi' ? 'अपनी फसल बेचें' : 'Sell Your Produce'}
          </h1>
          <p className="text-sm text-[#66736A] mt-0.5">
            {language === 'hi'
              ? 'बोलकर या नीचे दी गई 4 आसान जानकारियाँ भरकर फसल लिस्ट करें।'
              : 'Use the simulated Hindi voice helper or fill the 4 fields below.'}
          </p>
        </div>

        <VoiceRecorder
          language={language}
          businessDate={businessDate}
          onApplyDraft={handleApplyVoiceDraft}
        />

        <form onSubmit={handleSubmit} className="fg-card p-5 sm:p-6 space-y-5">
          <CropSelector
            value={cropCode}
            customName={customCropName}
            onChange={setCropCode}
            onCustomNameChange={setCustomCropName}
            language={language}
            label={language === 'hi' ? '1. फसल चुनें' : '1. Select Produce'}
            error={fieldErrors.cropName}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <QuantityInput
              id="sell-quantity"
              label={language === 'hi' ? '2. उपलब्ध मात्रा (किलो में)' : '2. Available Quantity (kg)'}
              value={quantityKg}
              onChange={setQuantityKg}
              language={language}
              error={fieldErrors.weightKg}
            />

            <PriceInput
              id="sell-price"
              label={language === 'hi' ? '3. आपका भाव (₹ प्रति किलो)' : '3. Your Asking Price (₹/kg)'}
              value={pricePerKg}
              onChange={setPricePerKg}
              language={language}
              error={fieldErrors.rateRupeesPerKg}
            />
          </div>

          <DateInput
            id="sell-date"
            label={language === 'hi' ? '4. कब से उपलब्ध है?' : '4. Available From'}
            value={availableDate}
            onChange={setAvailableDate}
            businessDate={businessDate}
            language={language}
            error={fieldErrors.availableDate}
          />

          {/* Optional Photo */}
          <div>
            <label className="block text-sm font-semibold text-[#18221B] mb-1.5">
              {language === 'hi' ? 'फसल की फोटो जोड़ें (वैकल्पिक)' : 'Add Produce Photo (Optional)'}
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-[8px] border border-[#DFE7DD] bg-white text-sm font-semibold text-[#18221B] hover:border-[#14532D] cursor-pointer">
                <Camera className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
                <span>{language === 'hi' ? 'फोटो चुनें' : 'Choose Photo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
              </label>
              {photoPreview && (
                <img
                  src={photoPreview}
                  alt="Uploaded produce preview"
                  className="h-12 w-16 rounded-[8px] object-cover border border-[#DFE7DD]"
                />
              )}
            </div>
          </div>

          {/* Live Gross Calculation Box */}
          <div className="rounded-[12px] border border-[#14532D]/25 bg-[#EAF5E9] p-4 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#18221B]">
                {language === 'hi' ? 'अनुमानित कुल मूल्य' : 'Estimated Gross Value'}
              </span>
              <span className="text-xl font-bold text-[#14532D] tabular-nums">
                {parsedGrams > 0 && parsedRatePaise > 0
                  ? `${formatWeight(parsedGrams, language)} × ${formatINR(parsedRatePaise)} = ${formatINR(liveGrossPaise)}`
                  : '₹0'}
              </span>
            </div>
            <p className="text-xs text-[#66736A]">
              {language === 'hi'
                ? 'नोट: इस राशि में खेत से FarmGate Hub तक लाने का किराया शामिल नहीं है।'
                : 'Note: Farm-to-hub transport expense is arranged by the farmer and is not deducted here.'}
            </p>
          </div>

          {submitError && (
            <ErrorState message={submitError} language={language} />
          )}

          <PrimaryButton type="submit" fullWidth loading={submitting}>
            {language === 'hi' ? 'फसल लिस्ट करें' : 'Publish Produce Listing'}
          </PrimaryButton>
        </form>
      </div>
    </AppShell>
  );
}
