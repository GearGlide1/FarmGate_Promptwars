import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, ShieldCheck, Truck } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { AppShell } from '../../app/AppShell';
import { getCropLabel } from '../../assets/cropAssets';
import { ConfirmationDialog } from '../../components/AccessibleDialog';
import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { PriceBreakdown } from '../../components/PriceBreakdown';
import { ErrorState, LoadingSkeleton } from '../../components/States';
import { formatINR, formatRate, formatWeight } from '../../domain/money';
import type { Quote } from '../../domain/types';
import { services } from '../../services';

export function OrderConfirmPage() {
  const { id } = useParams<{ id: string }>();
  const { user, language, storeTick, loginDemoRole, showTransactionFeedback } = useApp();
  const navigate = useNavigate();
  const isFarmer = user?.role === 'farmer';

  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [previewTransportRupees, setPreviewTransportRupees] = useState(800);

  const loadQuote = async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const q = await services.orders.getQuote(id);
      setQuote(q);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load quote.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuote();
  }, [id, storeTick]);

  const handleConfirm = async () => {
    if (!quote) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await services.orders.confirmQuote(quote.id);
      setQuote(res.quote);
      setConfirmOpen(false);
      const confirmedOrder = res.order;
      if (confirmedOrder) {
        showTransactionFeedback({
          status: 'success',
          title: language === 'hi' ? 'आपका ऑर्डर पक्का हो गया!' : 'Order confirmed',
          message:
            language === 'hi'
              ? 'किसान और खरीदार दोनों ने ऑर्डर की पुष्टि कर दी है।'
              : 'Both the farmer and buyer have confirmed this order.',
          details: [
            { label: language === 'hi' ? 'ऑर्डर ID' : 'Order ID', value: confirmedOrder.id },
            {
              label: language === 'hi' ? 'फसल' : 'Produce',
              value: getCropLabel(
                res.quote.cropCode,
                res.quote.cropName,
                res.quote.cropNameHi,
                language
              ),
            },
            {
              label: language === 'hi' ? 'मात्रा' : 'Quantity',
              value: formatWeight(res.quote.agreedWeightG, language),
            },
            {
              label: language === 'hi' ? 'तय भाव' : 'Agreed rate',
              value: formatRate(res.quote.ratePaisePerKg, language),
            },
            {
              label: language === 'hi'
                ? (isFarmer ? 'फसल का कुल मूल्य' : 'कुल खरीदार देय राशि')
                : (isFarmer ? 'Gross produce payment' : 'Total buyer payable'),
              value: formatINR(
                isFarmer ? res.quote.produceValuePaise : res.quote.buyerTotalPaise
              ),
            },
          ],
          primaryLabel: language === 'hi' ? 'ऑर्डर देखें' : 'View order',
          secondaryLabel: language === 'hi' ? 'ठीक है' : 'Done',
          onPrimary: () => navigate(`/orders/${confirmedOrder.id}`),
        });
      } else {
        showTransactionFeedback({
          status: 'pending',
          title: language === 'hi' ? 'पुष्टि दर्ज हो गई' : 'Confirmation recorded',
          message:
            language === 'hi'
              ? 'अब दूसरे पक्ष की पुष्टि बाकी है। दोनों पक्षों की पुष्टि के बाद ही ऑर्डर पक्का होगा।'
              : 'Waiting for the other party. The order is final only after both parties confirm.',
          primaryLabel: language === 'hi' ? 'ठीक है' : 'Okay',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Confirmation failed.');
      setConfirmOpen(false);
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

  if (!quote) {
    return (
      <AppShell>
        <ErrorState message={error || 'Quote not found.'} onRetry={loadQuote} language={language} />
      </AppShell>
    );
  }

  const currentUserConfirmed = isFarmer
    ? Boolean(quote.farmerConfirmedAt)
    : Boolean(quote.buyerConfirmedAt);
  const counterpartyRole = isFarmer ? 'buyer' : 'farmer';

  return (
    <AppShell>
      <div className="mx-auto max-w-[960px] space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#18221B]">
            {language === 'hi'
              ? 'ऑर्डर पुष्टि और पारदर्शी मूल्य विवरण'
              : 'Order Confirmation & Transparent Pricing'}
          </h1>
          <p className="text-sm text-[#66736A] mt-0.5">
            {language === 'hi'
              ? 'दोनों पक्षों (किसान और खरीदार) की पुष्टि के बाद ही ऑर्डर पक्का होगा।'
              : 'Order is committed only after both Farmer and Buyer confirm this exact quote version.'}
          </p>
        </div>

        {error && <ErrorState message={error} onRetry={loadQuote} language={language} />}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Terms & Responsibilities */}
          <section className="lg:col-span-6 fg-card p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-[#18221B]">
                {language === 'hi' ? 'तय शर्तें और समय' : 'Agreed Terms & Schedule'}
              </h2>
              <div className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[#66736A]">
                    {language === 'hi' ? 'फसल व मात्रा' : 'Produce & Quantity'}
                  </span>
                  <span className="font-bold text-[#18221B]">
                    {getCropLabel(quote.cropCode, quote.cropName, quote.cropNameHi, language)} —{' '}
                    {formatWeight(quote.agreedWeightG, language)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#66736A]">
                    {language === 'hi' ? 'तय भाव' : 'Agreed Hub Rate'}
                  </span>
                  <span className="font-bold text-[#14532D] tabular-nums">
                    {formatRate(quote.ratePaisePerKg, language)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#66736A]">
                    {language === 'hi' ? 'हब पर पहुँचने का समय' : 'Hub Arrival Schedule'}
                  </span>
                  <span className="font-medium text-[#18221B] text-right">
                    {quote.hubArrivalSchedule}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#66736A]">
                    {language === 'hi' ? 'खरीदार डिलीवरी समय' : 'Buyer Delivery Window'}
                  </span>
                  <span className="font-medium text-[#18221B] text-right">
                    {quote.buyerDeliveryWindow}
                  </span>
                </div>
              </div>
            </div>

            {/* Explicit Responsibility Split */}
            <div className="rounded-[12px] border border-[#DFE7DD] bg-[#F8FAF7] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#18221B]">
                <Truck className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
                <span>
                  {language === 'hi' ? 'परिवहन जिम्मेदारी विभाजन' : 'Transport Responsibility Split'}
                </span>
              </div>
              <ul className="space-y-1.5 text-xs text-[#18221B] list-disc pl-4">
                <li>
                  {language === 'hi'
                    ? 'किसान अपने खेत से FarmGate Hub (फुलवारी शरीफ) तक फसल लाने का परिवहन और खर्च स्वयं संभालते हैं।'
                    : 'Farmer arranges and bears transport from farm to FarmGate Hub (Phulwari Sharif).'}
                </li>
                <li>
                  {language === 'hi'
                    ? 'हब पर तौल, गुणवत्ता जाँच और हब से खरीदार तक डिलीवरी FarmGate द्वारा की जाती है।'
                    : 'FarmGate handles physical weighing, quality inspection, and hub-to-buyer delivery.'}
                </li>
                <li>
                  {language === 'hi'
                    ? 'अंतिम भुगतान हब पर जाँच के बाद स्वीकृत वजन (Accepted Weight) के आधार पर तय होता है।'
                    : 'Final settlement is based on accepted weight after physical hub inspection.'}
                </li>
              </ul>
            </div>

            {/* Dual-Party Confirmation Gate */}
            <div className="rounded-[12px] border border-[#DFE7DD] bg-white p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#18221B]">
                {language === 'hi' ? 'दो-पक्षीय पुष्टि स्थिति' : 'Two-Party Confirmation Status'}
              </h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div
                  className={`rounded-[8px] border p-3 ${
                    quote.farmerConfirmedAt
                      ? 'bg-[#EAF5E9] border-[#15803D]'
                      : 'bg-[#F8FAF7] border-[#DFE7DD]'
                  }`}
                >
                  <div className="text-xs text-[#66736A]">
                    {language === 'hi' ? 'किसान' : 'Farmer'} ({quote.farmerName})
                  </div>
                  <div className="mt-1 font-bold flex items-center gap-1.5 text-[#18221B]">
                    {quote.farmerConfirmedAt ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                        <span>{language === 'hi' ? 'पुष्ट (Confirmed)' : 'Confirmed'}</span>
                      </>
                    ) : (
                      <>
                        <Clock className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                        <span>{language === 'hi' ? 'प्रतीक्षारत' : 'Pending'}</span>
                      </>
                    )}
                  </div>
                </div>

                <div
                  className={`rounded-[8px] border p-3 ${
                    quote.buyerConfirmedAt
                      ? 'bg-[#EAF5E9] border-[#15803D]'
                      : 'bg-[#F8FAF7] border-[#DFE7DD]'
                  }`}
                >
                  <div className="text-xs text-[#66736A]">
                    {language === 'hi' ? 'खरीदार' : 'Buyer'} ({quote.buyerName})
                  </div>
                  <div className="mt-1 font-bold flex items-center gap-1.5 text-[#18221B]">
                    {quote.buyerConfirmedAt ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                        <span>{language === 'hi' ? 'पुष्ट (Confirmed)' : 'Confirmed'}</span>
                      </>
                    ) : (
                      <>
                        <Clock className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                        <span>{language === 'hi' ? 'प्रतीक्षारत' : 'Pending'}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Right: Financial Breakdown & Action */}
          <section className="lg:col-span-6 fg-card p-5 sm:p-6 space-y-5">
            <h2 className="text-lg font-bold text-[#18221B]">
              {isFarmer
                ? language === 'hi'
                  ? 'किसान आय विवरण'
                  : 'Farmer Proceeds Breakdown'
                : language === 'hi'
                  ? 'खरीदार देय राशि विवरण'
                  : 'Buyer Financial Breakdown'}
            </h2>

            <PriceBreakdown
              roleView={isFarmer ? 'farmer' : 'buyer'}
              language={language}
              weightG={quote.agreedWeightG}
              ratePaisePerKg={quote.ratePaisePerKg}
              produceValuePaise={quote.produceValuePaise}
              serviceFeePaise={quote.serviceFeePaise}
              serviceFeeBasisPoints={quote.serviceFeeBasisPoints}
              deliveryFeePaise={quote.deliveryFeePaise}
              buyerTotalPaise={quote.buyerTotalPaise}
              farmerTransportExpensePaise={previewTransportRupees * 100}
              onUpdateTransportExpense={(r) => setPreviewTransportRupees(r)}
              editableTransport={isFarmer}
            />

            <div className="rounded-[8px] bg-[#F8FAF7] border border-[#DFE7DD] px-3.5 py-2.5 text-xs text-[#66736A] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#14532D] shrink-0" aria-hidden="true" />
              <span>
                {language === 'hi'
                  ? 'डेमो / सिम्युलेटेड निपटान — कोई वास्तविक धनराशि नहीं काटी जाएगी।'
                  : 'Demo / Simulated Settlement — No real money is charged or transferred.'}
              </span>
            </div>

            {quote.orderId ? (
              <PrimaryButton
                type="button"
                fullWidth
                onClick={() => navigate(`/orders/${quote.orderId}`)}
              >
                <span>
                  {language === 'hi' ? `ऑर्डर ${quote.orderId} देखें` : `Track Order ${quote.orderId}`}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </PrimaryButton>
            ) : !currentUserConfirmed ? (
              <PrimaryButton
                type="button"
                fullWidth
                onClick={() => setConfirmOpen(true)}
              >
                {language === 'hi' ? 'ऑर्डर पक्का करें' : 'Confirm Order'}
              </PrimaryButton>
            ) : (
              <div className="space-y-3">
                <div className="rounded-[8px] border border-[#15803D] bg-[#EAF5E9] p-3 text-sm font-semibold text-[#15803D]">
                  {language === 'hi'
                    ? 'आपने पुष्टि कर दी है। दूसरे पक्ष की पुष्टि के बाद ऑर्डर बन जाएगा।'
                    : 'Your confirmation is saved. Order will be created once the counterparty confirms.'}
                </div>
                <SecondaryButton
                  type="button"
                  fullWidth
                  onClick={() => loginDemoRole(counterpartyRole)}
                >
                  {language === 'hi'
                    ? `डेमो: ${counterpartyRole === 'buyer' ? 'खरीदार (Green Valley)' : 'किसान (Rajesh)'} बनकर पुष्टि करें`
                    : `Demo: Switch to ${counterpartyRole === 'buyer' ? 'Buyer (Green Valley)' : 'Farmer (Rajesh)'} to Confirm`}
                </SecondaryButton>
              </div>
            )}
          </section>
        </div>
      </div>

      <ConfirmationDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        loading={submitting}
        title={language === 'hi' ? 'ऑर्डर की पुष्टि करें' : 'Confirm Order Terms'}
        description={
          language === 'hi'
            ? 'क्या आप इस भाव, मात्रा और डिलीवरी शर्तों से सहमत हैं? पुष्टि के बाद इसे बदला नहीं जा सकेगा।'
            : 'Do you confirm these exact produce, rate, and responsibility terms? This locks your commitment.'
        }
        confirmLabel={language === 'hi' ? 'हाँ, पक्का करें' : 'Yes, Confirm'}
        cancelLabel={language === 'hi' ? 'रद्द करें' : 'Cancel'}
      />
    </AppShell>
  );
}
