import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, History, MessageSquare } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { AppShell } from '../../app/AppShell';
import { getCropImage, getCropLabel } from '../../assets/cropAssets';
import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { PriceInput, QuantityInput } from '../../components/FormFields';
import { ErrorState, LoadingSkeleton } from '../../components/States';
import { computeOrderTotals, formatINR, formatRate, formatWeight } from '../../domain/money';
import type { Deal } from '../../domain/types';
import { services } from '../../services';

export function DealPage() {
  const { id } = useParams<{ id: string }>();
  const { user, language, storeTick, showTransactionFeedback } = useApp();
  const navigate = useNavigate();

  const [deal, setDeal] = useState<Deal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showCounterForm, setShowCounterForm] = useState(false);
  const [counterRate, setCounterRate] = useState('23');
  const [counterWeight, setCounterWeight] = useState('500');
  const [counterNote, setCounterNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadDeal = async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await services.deals.getDeal(id);
      setDeal(data);
      const latest = data.offers[data.offers.length - 1];
      if (latest) {
        setCounterRate(String(latest.ratePaisePerKg / 100));
        setCounterWeight(String(latest.weightG / 1000));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load negotiation.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeal();
  }, [id, storeTick]);

  const handleAccept = async () => {
    if (!deal) return;
    setSubmitting(true);
    setError('');
    try {
      const { quote } = await services.deals.acceptLatestOffer(deal.id, deal.currentOfferVersion);
      showTransactionFeedback({
        status: 'pending',
        title: language === 'hi' ? 'ऑफर स्वीकार हुआ' : 'Offer accepted',
        message:
          language === 'hi'
            ? 'ऑर्डर तभी पक्का होगा जब किसान और खरीदार दोनों इसी कोटेशन की पुष्टि करेंगे।'
            : 'The order is not final until both the farmer and buyer confirm this quote.',
        details: [
          { label: language === 'hi' ? 'कोटेशन' : 'Quote', value: quote.id },
          {
            label: language === 'hi' ? 'फसल' : 'Produce',
            value: getCropLabel(quote.cropCode, quote.cropName, quote.cropNameHi, language),
          },
          {
            label: language === 'hi' ? 'मात्रा' : 'Quantity',
            value: formatWeight(quote.agreedWeightG, language),
          },
          {
            label: language === 'hi' ? 'तय भाव' : 'Agreed rate',
            value: formatRate(quote.ratePaisePerKg, language),
          },
        ],
        primaryLabel: language === 'hi' ? 'कोटेशन की पुष्टि करें' : 'Review quote',
        secondaryLabel: language === 'hi' ? 'बाद में' : 'Later',
        onPrimary: () => navigate(`/orders/${quote.id}/confirm`),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not accept offer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCounterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deal) return;
    setSubmitting(true);
    setError('');
    try {
      const updated = await services.deals.submitOffer(
        deal.id,
        {
          rateRupeesPerKg: Number(counterRate),
          weightKg: Number(counterWeight),
          note: counterNote,
        },
        deal.currentOfferVersion
      );
      setDeal(updated);
      setShowCounterForm(false);
      setCounterNote('');
      const submittedOffer = updated.offers[updated.offers.length - 1];
      showTransactionFeedback({
        status: 'success',
        title: language === 'hi' ? 'नया भाव भेज दिया गया' : 'Counteroffer sent',
        message:
          language === 'hi'
            ? 'आपका प्रस्ताव खरीदार को भेज दिया गया है। जवाब मिलने पर यहाँ दिखेगा।'
            : 'Your proposal was sent to the buyer. Their response will appear here.',
        details: submittedOffer
          ? [
              {
                label: language === 'hi' ? 'प्रस्तावित भाव' : 'Proposed rate',
                value: formatRate(submittedOffer.ratePaisePerKg, language),
              },
              {
                label: language === 'hi' ? 'मात्रा' : 'Quantity',
                value: formatWeight(submittedOffer.weightG, language),
              },
              {
                label: language === 'hi' ? 'कुल फसल मूल्य' : 'Total produce value',
                value: formatINR(
                  computeOrderTotals({
                    billableWeightG: submittedOffer.weightG,
                    ratePaisePerKg: submittedOffer.ratePaisePerKg,
                    serviceFeeBasisPoints: 0,
                    deliveryFeePaise: 0,
                  }).produceValuePaise
                ),
              },
            ]
          : [],
        primaryLabel: language === 'hi' ? 'ठीक है' : 'Done',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit counter-offer.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <LoadingSkeleton rows={3} />
      </AppShell>
    );
  }

  if (!deal) {
    return (
      <AppShell>
        <ErrorState message={error || 'Negotiation not found.'} onRetry={loadDeal} language={language} />
      </AppShell>
    );
  }

  const latestOffer = deal.offers[deal.offers.length - 1];
  const totals = latestOffer
    ? computeOrderTotals({
        billableWeightG: latestOffer.weightG,
        ratePaisePerKg: latestOffer.ratePaisePerKg,
        serviceFeeBasisPoints: 0,
        deliveryFeePaise: 0,
      })
    : { produceValuePaise: 0 };

  const isAlreadyConverted = deal.status === 'converted';

  return (
    <AppShell>
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{language === 'hi' ? 'वापस जाएं' : 'Back'}</span>
        </button>

        {error && <ErrorState message={error} onRetry={loadDeal} language={language} />}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Produce & Transaction Context */}
          <section className="lg:col-span-7 fg-card overflow-hidden">
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-4">
                  <img
                    src={getCropImage(deal.cropCode)}
                    alt={getCropLabel(deal.cropCode, deal.cropName, deal.cropNameHi, language)}
                    loading="lazy"
                    decoding="async"
                    className="h-20 w-20 shrink-0 rounded-[10px] object-cover"
                  />
                  <div className="min-w-0">
                    <h1 className="text-2xl font-bold text-[#18221B]">
                      {getCropLabel(deal.cropCode, deal.cropName, deal.cropNameHi, language)}
                    </h1>
                    <p className="text-sm text-[#66736A] mt-0.5">
                      {user?.role === 'farmer'
                        ? `${language === 'hi' ? 'खरीदार:' : 'Buyer:'} ${deal.buyerName} · ${language === 'hi' ? deal.buyerLocalityHi : deal.buyerLocality}`
                        : `${language === 'hi' ? 'किसान:' : 'Farmer:'} ${language === 'hi' ? deal.farmerNameHi : deal.farmerName}`}
                    </p>
                  </div>
                </div>
                <span className="rounded-[6px] bg-[#EAF5E9] border border-[#14532D]/20 px-3 py-1 text-xs font-bold text-[#14532D] uppercase">
                  {deal.status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-[10px] border border-[#DFE7DD] bg-[#F8FAF7] p-4 text-sm">
                <div>
                  <div className="text-xs text-[#66736A]">
                    {language === 'hi' ? 'मात्रा' : 'Quantity'}
                  </div>
                  <div className="font-bold text-[#18221B] tabular-nums">
                    {latestOffer ? formatWeight(latestOffer.weightG, language) : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#66736A]">
                    {language === 'hi' ? 'हब पर पहुँचने का समय' : 'Expected Hub Arrival'}
                  </div>
                  <div className="font-semibold text-[#18221B]">
                    {latestOffer?.hubArrivalWindow || 'Tomorrow, 10:00 AM'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#66736A]">
                    {language === 'hi' ? 'खरीदार डिलीवरी समय' : 'Buyer Delivery Window'}
                  </div>
                  <div className="font-semibold text-[#18221B]">
                    {latestOffer?.deliveryWindow || 'Tomorrow, 4:00 PM – 6:00 PM'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#66736A]">
                    {language === 'hi' ? 'गुणवत्ता अपेक्षा' : 'Quality Expectations'}
                  </div>
                  <div className="font-semibold text-[#18221B]">
                    {deal.qualityExpectations || 'Grade A, clean & dry'}
                  </div>
                </div>
              </div>

              {/* Offer History */}
              <div className="pt-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#18221B] mb-3">
                  <History className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
                  <span>{language === 'hi' ? 'बातचीत का इतिहास' : 'Offer History'}</span>
                </h2>
                <div className="space-y-2">
                  {deal.offers.map((offer) => (
                    <div
                      key={offer.id}
                      className="rounded-[8px] border border-[#DFE7DD] bg-white px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <span className="font-bold text-[#18221B]">{offer.authorName}</span>
                        <span className="ml-2 text-xs text-[#66736A]">
                          ({offer.authorRole === 'farmer' ? (language === 'hi' ? 'किसान' : 'Farmer') : (language === 'hi' ? 'खरीदार' : 'Buyer')})
                        </span>
                        {offer.note && (
                          <p className="text-xs text-[#66736A] mt-0.5 flex items-center gap-1">
                            <MessageSquare className="h-3 w-3" aria-hidden="true" />
                            <span>{offer.note}</span>
                          </p>
                        )}
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-bold text-[#14532D]">
                          {formatRate(offer.ratePaisePerKg, language)}
                        </div>
                        <div className="text-xs text-[#66736A]">
                          {formatWeight(offer.weightG, language)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Right 5 Cols: Structured Negotiation Panel */}
          <aside className="lg:col-span-5 fg-card p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-[#18221B]">
                {language === 'hi' ? 'भाव और शर्तें' : 'Current Proposed Terms'}
              </h2>
              <p className="text-xs text-[#66736A] mt-0.5">
                {language === 'hi'
                  ? 'प्रस्ताव स्वीकार करने के बाद दोनों पक्षों की पुष्टि पर ऑर्डर पक्का होगा।'
                  : 'Accepting locks terms into a quote for two-party confirmation.'}
              </p>
            </div>

            {latestOffer && (
              <div className="rounded-[12px] border border-[#14532D]/25 bg-[#EAF5E9] p-4 space-y-2.5">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-[#18221B]">
                    {language === 'hi' ? 'नवीनतम प्रस्तावित भाव' : 'Latest proposed rate'}
                  </span>
                  <span className="text-xl font-bold text-[#14532D] tabular-nums">
                    {formatRate(latestOffer.ratePaisePerKg, language)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-[#18221B]">
                    {language === 'hi' ? 'मात्रा' : 'Quantity'}
                  </span>
                  <span className="font-bold text-[#18221B] tabular-nums">
                    {formatWeight(latestOffer.weightG, language)}
                  </span>
                </div>
                <div className="flex justify-between items-center border-t border-[#14532D]/20 pt-2.5">
                  <span className="text-sm font-bold text-[#18221B]">
                    {language === 'hi' ? 'कुल फसल मूल्य' : 'Total produce value'}
                  </span>
                  <span className="text-2xl font-bold text-[#14532D] tabular-nums">
                    {formatINR(totals.produceValuePaise)}
                  </span>
                </div>
              </div>
            )}

            {isAlreadyConverted && deal.activeQuoteId ? (
              <div className="space-y-3">
                <div className="rounded-[8px] border border-[#15803D] bg-[#EAF5E9] p-3 text-sm font-semibold text-[#15803D] flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>
                    {language === 'hi'
                      ? 'यह सौदा ऑर्डर में बदल चुका है।'
                      : 'This deal has been converted into an order.'}
                  </span>
                </div>
                <PrimaryButton
                  type="button"
                  fullWidth
                  onClick={() => navigate(`/orders/${deal.activeQuoteId}/confirm`)}
                >
                  {language === 'hi' ? 'कोटेशन / ऑर्डर देखें' : 'View Quote / Order'}
                </PrimaryButton>
              </div>
            ) : (
              <div className="space-y-3">
                <PrimaryButton
                  type="button"
                  fullWidth
                  loading={submitting}
                  onClick={handleAccept}
                >
                  <span>
                    {deal.activeQuoteId
                      ? language === 'hi'
                        ? 'कोटेशन पुष्टि पृष्ठ पर जाएं'
                        : 'Proceed to Quote Confirmation'
                      : language === 'hi'
                        ? 'ऑफर स्वीकार करें'
                        : 'Accept Offer'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </PrimaryButton>

                {!showCounterForm ? (
                  <SecondaryButton
                    type="button"
                    fullWidth
                    onClick={() => setShowCounterForm(true)}
                  >
                    {language === 'hi' ? 'नया भाव दें (Counter Offer)' : 'Send Counter Offer'}
                  </SecondaryButton>
                ) : (
                  <form
                    onSubmit={handleCounterSubmit}
                    className="rounded-[12px] border border-[#DFE7DD] bg-[#F8FAF7] p-4 space-y-3"
                  >
                    <h3 className="text-sm font-bold text-[#18221B]">
                      {language === 'hi' ? 'अपना नया प्रस्ताव लिखें' : 'Your Counter Offer'}
                    </h3>
                    <PriceInput
                      id="counter-rate"
                      label={language === 'hi' ? 'नया भाव (₹/किलो)' : 'Proposed Rate (₹/kg)'}
                      value={counterRate}
                      onChange={setCounterRate}
                      language={language}
                    />
                    <QuantityInput
                      id="counter-qty"
                      label={language === 'hi' ? 'मात्रा (किलो)' : 'Quantity (kg)'}
                      value={counterWeight}
                      onChange={setCounterWeight}
                      language={language}
                      quickSteps={[]}
                    />
                    <div>
                      <label
                        htmlFor="counter-note"
                        className="block text-sm font-semibold text-[#18221B] mb-1"
                      >
                        {language === 'hi' ? 'संदेश (वैकल्पिक)' : 'Note (optional)'}
                      </label>
                      <input
                        id="counter-note"
                        type="text"
                        value={counterNote}
                        onChange={(e) => setCounterNote(e.target.value)}
                        placeholder={
                          language === 'hi'
                            ? 'जैसे: साफ़ ग्रेड A प्याज ₹23 में दे सकता हूँ'
                            : 'e.g., Can supply Grade A dry onion at ₹23/kg'
                        }
                        className="w-full min-h-[44px] rounded-[8px] border border-[#DFE7DD] bg-white px-3 py-2 text-sm text-[#18221B]"
                      />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <SecondaryButton
                        type="button"
                        onClick={() => setShowCounterForm(false)}
                        className="flex-1"
                      >
                        {language === 'hi' ? 'रद्द करें' : 'Cancel'}
                      </SecondaryButton>
                      <PrimaryButton type="submit" loading={submitting} className="flex-1">
                        {language === 'hi' ? 'ऑफर भेजें' : 'Submit Offer'}
                      </PrimaryButton>
                    </div>
                  </form>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
