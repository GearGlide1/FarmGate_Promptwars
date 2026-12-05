import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, ClipboardCheck, ShieldAlert } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { AppShell } from '../../app/AppShell';
import { HubShell } from '../../app/HubShell';
import { getCropLabel } from '../../assets/cropAssets';
import { PrimaryButton } from '../../components/Buttons';
import { OrderProgressTimeline } from '../../components/OrderProgressTimeline';
import { PriceBreakdown } from '../../components/PriceBreakdown';
import { ErrorState, LoadingSkeleton } from '../../components/States';
import { formatINR, formatWeight } from '../../domain/money';
import type { Order } from '../../domain/types';
import { services } from '../../services';

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, language, storeTick, notify } = useApp();
  const navigate = useNavigate();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmingAmend, setConfirmingAmend] = useState(false);

  const loadOrder = async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await services.orders.getOrder(id);
      setOrder(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [id, storeTick]);

  const handleUpdateTransport = async (rupees: number) => {
    if (!order) return;
    try {
      const updated = await services.orders.updateFarmerTransportExpense(order.id, rupees);
      setOrder(updated);
      notify(
        'success',
        language === 'hi' ? 'परिवहन खर्च सहेजा गया।' : 'Transport estimate updated.'
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not update expense.');
    }
  };

  const handleConfirmAmendment = async () => {
    if (!order) return;
    setConfirmingAmend(true);
    try {
      const updated = await services.orders.confirmWeightAmendment(order.id);
      setOrder(updated);
      notify(
        'success',
        language === 'hi' ? 'संशोधित वजन की पुष्टि हो गई।' : 'Weight amendment confirmed.'
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to confirm amendment.');
    } finally {
      setConfirmingAmend(false);
    }
  };

  const Shell = user?.role === 'hub' ? HubShell : AppShell;

  if (loading) {
    return (
      <Shell>
        <LoadingSkeleton rows={3} />
      </Shell>
    );
  }

  if (!order) {
    return (
      <Shell>
        <ErrorState message={error || 'Order not found.'} onRetry={loadOrder} language={language} />
      </Shell>
    );
  }

  const isFarmer = user?.role === 'farmer';
  const roleView = user?.role === 'hub' ? 'hub' : isFarmer ? 'farmer' : 'buyer';

  const getNextActionBanner = () => {
    if (order.exceptionStatus !== 'NONE') {
      return language === 'hi'
        ? `यह ऑर्डर होल्ड पर है (${order.exceptionStatus}): ${order.exceptionReason || ''}`
        : `Order is on hold (${order.exceptionStatus}): ${order.exceptionReason || ''}`;
    }
    if (order.stage === 'AWAITING_HUB') {
      if (isFarmer) {
        return language === 'hi'
          ? 'अपनी फसल कल सुबह 10 बजे FarmGate Hub (फुलवारी शरीफ) तक पहुँचाएँ।'
          : 'Bring your produce to FarmGate Hub (Phulwari Sharif) tomorrow by 10:00 AM.';
      }
      if (user?.role === 'hub') {
        return language === 'hi'
          ? 'हब पर आवक और तौल दर्ज करने के लिए Hub Dashboard पर जाएं।'
          : 'Go to Hub Dashboard to receive this batch and record physical inspection.';
      }
      return language === 'hi'
        ? 'किसान द्वारा FarmGate Hub पर फसल पहुँचाने की प्रतीक्षा है।'
        : 'Awaiting farmer arrival at FarmGate Hub (Phulwari Sharif).';
    }
    if (order.stage === 'QUALITY_CHECKED' && order.amendment?.status === 'pending') {
      return language === 'hi'
        ? 'स्वीकृत वजन कम होने के कारण संशोधित कोटेशन की पुष्टि आवश्यक है।'
        : 'Weight shortfall detected at inspection. Both parties must confirm the revised quote before dispatch.';
    }
    if (order.stage === 'READY_FOR_DISPATCH') {
      return language === 'hi'
        ? 'गुणवत्ता जाँच पूरी। वाहन डिस्पैच के लिए तैयार।'
        : 'Quality inspection approved. Ready for hub vehicle dispatch.';
    }
    if (order.stage === 'OUT_FOR_DELIVERY') {
      return language === 'hi'
        ? `वाहन निकल चुका है (${order.dispatchId})। खरीदार तक डिलीवरी प्रक्रिया में है।`
        : `Dispatched (${order.dispatchId}). Out for delivery to ${order.deliveryAddress}.`;
    }
    if (order.stage === 'DELIVERED') {
      return language === 'hi'
        ? `डिलीवरी पूर्ण (${order.recipientAck || ''})। डेमो भुगतान निपटान बाकी है।`
        : `Delivered (acknowledged by ${order.recipientAck || 'recipient'}). Ready for simulated settlement.`;
    }
    return language === 'hi'
      ? 'ऑर्डर और सिम्युलेटेड भुगतान (Demo) पूरा हो चुका है।'
      : 'Order completed and simulated settlement recorded (Demo).';
  };

  const userCanConfirmAmendment =
    order.amendment?.status === 'pending' &&
    order.amendment.type === 'SHORTFALL' &&
    ((isFarmer && !order.amendment.farmerConfirmedAt) ||
      (user?.role === 'buyer' && !order.amendment.buyerConfirmedAt));

  return (
    <Shell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] hover:underline cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{language === 'hi' ? 'सभी ऑर्डर' : 'All Orders'}</span>
          </button>

          {user?.role === 'hub' && (
            <PrimaryButton type="button" onClick={() => navigate('/hub/dashboard')}>
              {language === 'hi' ? 'Hub डैशबोर्ड पर कार्रवाई करें' : 'Manage in Hub Dashboard'}
            </PrimaryButton>
          )}
        </div>

        {/* Title & Next Action Banner */}
        <div className="fg-card p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-sm font-bold text-[#14532D] tabular-nums">{order.id}</span>
              <h1 className="text-2xl font-bold text-[#18221B]">
                {getCropLabel(order.cropCode, order.cropName, order.cropNameHi, language)} ·{' '}
                {formatWeight(order.billableWeightG, language)}
              </h1>
              <p className="text-sm text-[#66736A]">
                {order.farmerName} → {order.buyerName} ({order.buyerLocality})
              </p>
            </div>
            {order.settlement && (
              <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#EAF5E9] border border-[#15803D] px-3 py-1.5 text-xs font-bold text-[#15803D]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {language === 'hi'
                    ? 'सिम्युलेटेड भुगतान पूर्ण (Demo)'
                    : 'Simulated Settlement Recorded (Demo)'}
                </span>
              </span>
            )}
          </div>

          <div
            className={`rounded-[10px] border p-3.5 flex items-start gap-2.5 text-sm font-semibold ${
              order.exceptionStatus !== 'NONE'
                ? 'bg-[#FEF2F2] border-[#B91C1C]/40 text-[#B91C1C]'
                : 'bg-[#FEF3C7] border-[#B45309]/30 text-[#18221B]'
            }`}
          >
            {order.exceptionStatus !== 'NONE' ? (
              <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{getNextActionBanner()}</span>
          </div>
        </div>

        {/* Shortfall / Excess Amendment Notice */}
        {order.amendment && (
          <div className="fg-card p-5 border-[#B45309]/40 bg-[#FFFBEB] space-y-3">
            <h2 className="text-base font-bold text-[#18221B]">
              {order.amendment.type === 'SHORTFALL'
                ? language === 'hi'
                  ? 'वजन में कमी — संशोधित कोटेशन'
                  : 'Accepted Weight Shortfall — Revised Quote'
                : order.amendment.type === 'EXCESS'
                  ? language === 'hi'
                    ? 'अतिरिक्त वजन दर्ज (बिल में वृद्धि नहीं)'
                    : 'Excess Weight Recorded (Buyer Bill Capped at Agreed Quantity)'
                  : language === 'hi'
                    ? 'पूर्ण बैच अस्वीकृत'
                    : 'Full Batch Rejected'}
            </h2>
            <p className="text-sm text-[#18221B]">
              Original agreed: {formatWeight(order.amendment.originalWeightG, language)} ·
              Revised billable: {formatWeight(order.amendment.revisedWeightG, language)} ·
              Revised Buyer Total: {formatINR(order.amendment.buyerTotalPaise)}
            </p>
            {order.amendment.dispositionNote && (
              <p className="text-xs text-[#66736A]">{order.amendment.dispositionNote}</p>
            )}
            {userCanConfirmAmendment && (
              <PrimaryButton
                type="button"
                onClick={handleConfirmAmendment}
                loading={confirmingAmend}
              >
                {language === 'hi' ? 'संशोधित वजन स्वीकार करें' : 'Confirm Revised Weight'}
              </PrimaryButton>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 6 Cols: 8-Stage Timeline + Inspection */}
          <div className="lg:col-span-6 space-y-5">
            <section className="fg-card p-5">
              <h2 className="text-lg font-bold text-[#18221B] mb-4">
                {language === 'hi' ? 'ऑर्डर की प्रगति (8 चरण)' : 'Order Progress (8 Stages)'}
              </h2>
              <OrderProgressTimeline stage={order.stage} language={language} />
            </section>

            {order.inspection && (
              <section className="fg-card p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-[#15803D]" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-[#18221B]">
                    {language === 'hi' ? 'हब गुणवत्ता जाँच रिपोर्ट' : 'Digital Hub Inspection Report'}
                  </h2>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-[8px] border border-[#DFE7DD] bg-[#F8FAF7] p-2.5">
                    <div className="text-xs text-[#66736A]">
                      {language === 'hi' ? 'प्राप्त' : 'Received'}
                    </div>
                    <div className="font-bold text-[#18221B] tabular-nums">
                      {formatWeight(order.inspection.receivedWeightG, language)}
                    </div>
                  </div>
                  <div className="rounded-[8px] border border-[#DFE7DD] bg-[#F8FAF7] p-2.5">
                    <div className="text-xs text-[#66736A]">
                      {language === 'hi' ? 'अस्वीकृत' : 'Rejected'}
                    </div>
                    <div className="font-bold text-[#B91C1C] tabular-nums">
                      {formatWeight(order.inspection.rejectedWeightG, language)}
                    </div>
                  </div>
                  <div className="rounded-[8px] border border-[#15803D] bg-[#EAF5E9] p-2.5">
                    <div className="text-xs text-[#14532D]">
                      {language === 'hi' ? 'स्वीकृत' : 'Accepted'}
                    </div>
                    <div className="font-bold text-[#15803D] tabular-nums">
                      {formatWeight(order.inspection.acceptedWeightG, language)}
                    </div>
                  </div>
                </div>
                <div className="text-sm space-y-1 pt-1">
                  <p>
                    <strong>{language === 'hi' ? 'ग्रेड / ताज़गी:' : 'Grade / Freshness:'}</strong>{' '}
                    {order.inspection.grade} · {order.inspection.freshness} · Damage:{' '}
                    {order.inspection.damage}
                  </p>
                  {order.inspection.observations && (
                    <p className="text-[#66736A]">{order.inspection.observations}</p>
                  )}
                  <p className="text-xs text-[#66736A]">
                    Approved by {order.inspection.inspectorName} (Revision #{order.inspection.revision})
                  </p>
                </div>
              </section>
            )}
          </div>

          {/* Right 6 Cols: Financial Breakdown */}
          <div className="lg:col-span-6 space-y-5">
            <section className="fg-card p-5 space-y-4">
              <h2 className="text-lg font-bold text-[#18221B]">
                {isFarmer
                  ? language === 'hi'
                    ? 'किसान भुगतान और शुद्ध आय'
                    : 'Farmer Proceeds & Net Estimate'
                  : language === 'hi'
                    ? 'वित्तीय विवरण'
                    : 'Financial Breakdown'}
              </h2>
              <PriceBreakdown
                roleView={roleView}
                language={language}
                weightG={order.billableWeightG}
                ratePaisePerKg={order.ratePaisePerKg}
                produceValuePaise={order.produceValuePaise}
                serviceFeePaise={order.serviceFeePaise}
                serviceFeeBasisPoints={order.serviceFeeBasisPoints}
                deliveryFeePaise={order.deliveryFeePaise}
                buyerTotalPaise={order.buyerTotalPaise}
                farmerTransportExpensePaise={order.farmerTransportExpensePaise}
                onUpdateTransportExpense={handleUpdateTransport}
                editableTransport={isFarmer}
              />

              {user?.role === 'hub' && (
                <div className="border-t border-[#DFE7DD] pt-3 text-sm flex justify-between">
                  <span className="text-[#66736A]">Farmer Gross Produce Value</span>
                  <span className="font-bold text-[#14532D] tabular-nums">
                    {formatINR(order.produceValuePaise)}
                  </span>
                </div>
              )}
            </section>

            {/* Audit Trail */}
            <section className="fg-card p-5">
              <h2 className="text-sm font-bold text-[#18221B] mb-3">
                {language === 'hi' ? 'ऑडिट लॉग' : 'Audit History'}
              </h2>
              <ul className="space-y-2 text-xs">
                {order.events.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-start justify-between gap-3 border-b border-[#DFE7DD] pb-2 last:border-b-0 last:pb-0"
                  >
                    <div>
                      <span className="font-bold text-[#18221B]">{ev.command}</span>
                      <p className="text-[#66736A]">{ev.reason}</p>
                    </div>
                    <span className="text-[#66736A] shrink-0">{ev.actorName}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </Shell>
  );
}
