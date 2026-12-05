import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  PackageCheck,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { HubShell } from '../../app/HubShell';
import { getCropLabel } from '../../assets/cropAssets';
import { AccessibleDialog } from '../../components/AccessibleDialog';
import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/States';
import { formatINR, formatWeight, parseKgToGrams } from '../../domain/money';
import { validateInspectionWeights } from '../../domain/orderLifecycle';
import type { InspectionRecord, Order, VehicleOption } from '../../domain/types';
import { services } from '../../services';

type HubQueueTab = 'expected' | 'ready' | 'delivery' | 'completed';

export function HubDashboardPage() {
  const { user, language, storeTick, notify, showTransactionFeedback } = useApp();

  const [tab, setTab] = useState<HubQueueTab>('expected');
  const [orders, setOrders] = useState<Order[]>([]);
  const [vehicles, setVehicles] = useState<VehicleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Receive & Inspect modal state
  const [inspectingOrder, setInspectingOrder] = useState<Order | null>(null);
  const [receivedKg, setReceivedKg] = useState('510');
  const [rejectedKg, setRejectedKg] = useState('10');
  const [freshness, setFreshness] = useState<InspectionRecord['freshness']>('Fresh');
  const [damage, setDamage] = useState<InspectionRecord['damage']>('Minor bruising');
  const [grade, setGrade] = useState<InspectionRecord['grade']>('Grade A');
  const [observations, setObservations] = useState('');
  const [inspectorName, setInspectorName] = useState(user?.name || 'Amit Verma');
  const [aiDraftUsed, setAiDraftUsed] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);
  const [inspectError, setInspectError] = useState('');
  const [submittingInspect, setSubmittingInspect] = useState(false);

  // Basic P0 Single-Order Dispatch modal
  const [dispatchingOrder, setDispatchingOrder] = useState<Order | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState('veh-three-wheeler');
  const [driverNote, setDriverNote] = useState('');
  const [dispatchError, setDispatchError] = useState('');
  const [submittingDispatch, setSubmittingDispatch] = useState(false);

  // Delivery Acknowledgement modal
  const [deliveringOrder, setDeliveringOrder] = useState<Order | null>(null);
  const [recipientAck, setRecipientAck] = useState('');
  const [submittingDelivery, setSubmittingDelivery] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [hubOrders, vehs] = await Promise.all([
        services.hub.listHubOrders(),
        services.hub.getVehicles(),
      ]);
      setOrders(hubOrders);
      setVehicles(vehs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load hub queues.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [storeTick]);

  const openInspect = (order: Order) => {
    setInspectingOrder(order);
    const agreedKg = order.agreedWeightG / 1000;
    setReceivedKg(order.id === 'FG-001' ? '510' : String(agreedKg));
    setRejectedKg(order.id === 'FG-001' ? '10' : '0');
    setFreshness('Fresh');
    setDamage('Minor bruising');
    setGrade('Grade A');
    setObservations('');
    setInspectorName(user?.name || 'Amit Verma');
    setAiDraftUsed(false);
    setInspectError('');
  };

  const handleAiDraft = async () => {
    if (!inspectingOrder) return;
    setDraftingAi(true);
    try {
      const draft = await services.ai.draftInspectionObservations({
        cropName: inspectingOrder.cropName,
        freshness,
        damage,
        grade,
      });
      setObservations(draft);
      setAiDraftUsed(true);
    } finally {
      setDraftingAi(false);
    }
  };

  const handleApproveInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectingOrder) return;
    setInspectError('');
    setSubmittingInspect(true);
    try {
      await services.hub.receiveAndApproveInspection(inspectingOrder.id, {
        receivedWeightKg: Number(receivedKg),
        rejectedWeightKg: Number(rejectedKg),
        freshness,
        damage,
        grade,
        observations,
        photoUrls: [],
        aiDraftUsed,
        inspectorName,
      });
      setInspectingOrder(null);
      showTransactionFeedback({
        status: 'success',
        title: language === 'hi' ? 'फसल हब पर प्राप्त हुई' : 'Produce received at hub',
        message:
          language === 'hi'
            ? 'तौल और गुणवत्ता जाँच दर्ज हो गई है। स्वीकृत मात्रा ऑर्डर में अपडेट होगी।'
            : 'The weight and quality inspection has been recorded. Accepted quantity is updated on the order.',
        details: [
          { label: language === 'hi' ? 'ऑर्डर ID' : 'Order ID', value: inspectingOrder.id },
          {
            label: language === 'hi' ? 'फसल' : 'Produce',
            value: getCropLabel(
              inspectingOrder.cropCode,
              inspectingOrder.cropName,
              inspectingOrder.cropNameHi,
              language
            ),
          },
          {
            label: language === 'hi' ? 'स्वीकृत मात्रा' : 'Accepted quantity',
            value: formatWeight(
              Math.max(0, Math.round((Number(receivedKg) - Number(rejectedKg)) * 1000)),
              language
            ),
          },
        ],
        primaryLabel: language === 'hi' ? 'ठीक है' : 'Done',
      });
      setTab('ready');
    } catch (err) {
      setInspectError(err instanceof Error ? err.message : 'Inspection approval failed.');
    } finally {
      setSubmittingInspect(false);
    }
  };

  const handleSingleDispatch = async () => {
    if (!dispatchingOrder) return;
    setDispatchError('');
    setSubmittingDispatch(true);
    try {
      const dispatch = await services.hub.dispatchOrders({
        orderIds: [dispatchingOrder.id],
        vehicleId: selectedVehicleId,
        driverNote,
      });
      setDispatchingOrder(null);
      showTransactionFeedback({
        status: 'success',
        title: language === 'hi' ? 'ऑर्डर डिस्पैच हो गया' : 'Order dispatched',
        message:
          language === 'hi'
            ? 'ऑर्डर हब से खरीदार तक भेज दिया गया है।'
            : 'The order has left the hub for delivery to the buyer.',
        details: [
          { label: language === 'hi' ? 'डिस्पैच ID' : 'Dispatch ID', value: dispatch.id },
          { label: language === 'hi' ? 'ऑर्डर ID' : 'Order ID', value: dispatchingOrder.id },
        ],
        primaryLabel: language === 'hi' ? 'ठीक है' : 'Done',
      });
      setTab('delivery');
    } catch (err) {
      setDispatchError(err instanceof Error ? err.message : 'Dispatch failed.');
    } finally {
      setSubmittingDispatch(false);
    }
  };

  const handleMarkDelivered = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliveringOrder) return;
    setSubmittingDelivery(true);
    try {
      await services.hub.markDelivered(deliveringOrder.id, { recipientAck });
      setDeliveringOrder(null);
      setRecipientAck('');
      showTransactionFeedback({
        status: 'success',
        title: language === 'hi' ? 'ऑर्डर डिलीवर हो गया' : 'Order delivered',
        message:
          language === 'hi'
            ? 'खरीदार की प्राप्ति दर्ज हो गई है। अब डेमो निपटान दर्ज किया जा सकता है।'
            : 'The buyer’s receipt has been recorded. Demo settlement can now be recorded.',
        details: [{ label: language === 'hi' ? 'ऑर्डर ID' : 'Order ID', value: deliveringOrder.id }],
        primaryLabel: language === 'hi' ? 'ठीक है' : 'Done',
      });
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to record delivery.');
    } finally {
      setSubmittingDelivery(false);
    }
  };

  const handleRecordSettlement = async (orderId: string) => {
    try {
      await services.hub.recordDemoSettlement(orderId);
      showTransactionFeedback({
        status: 'success',
        title: language === 'hi' ? 'डेमो निपटान पूरा हुआ' : 'Demo settlement completed',
        message:
          language === 'hi'
            ? 'यह केवल सिम्युलेटेड रिकॉर्ड है — कोई वास्तविक धनराशि नहीं भेजी गई।'
            : 'This is a simulated record only — no real money was transferred.',
        details: [{ label: language === 'hi' ? 'ऑर्डर ID' : 'Order ID', value: orderId }],
        primaryLabel: language === 'hi' ? 'ठीक है' : 'Done',
      });
      setTab('completed');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Settlement failed.');
    }
  };

  const expectedOrders = orders.filter(
    (o) => o.stage === 'AWAITING_HUB' || o.stage === 'RECEIVED_AT_HUB' || o.stage === 'QUALITY_CHECKED'
  );
  const readyOrders = orders.filter((o) => o.stage === 'READY_FOR_DISPATCH');
  const deliveryOrders = orders.filter(
    (o) => o.stage === 'OUT_FOR_DELIVERY' || o.stage === 'DELIVERED'
  );
  const completedOrders = orders.filter((o) => o.stage === 'PAYMENT_SETTLED');

  const activeList =
    tab === 'expected'
      ? expectedOrders
      : tab === 'ready'
        ? readyOrders
        : tab === 'delivery'
          ? deliveryOrders
          : completedOrders;

  const recG = parseKgToGrams(receivedKg);
  const rejG = parseKgToGrams(rejectedKg);
  const liveWeightCheck =
    recG !== null && rejG !== null ? validateInspectionWeights(recG, rejG) : null;

  return (
    <HubShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#18221B]">
              {language === 'hi' ? 'हब संचालन और गुणवत्ता जाँच' : 'Hub Operations & Quality Inspection'}
            </h1>
            <p className="text-sm text-[#66736A]">
              FarmGate Hub · Phulwari Sharif, Patna
            </p>
          </div>
          <Link
            to="/hub/dispatch"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-[8px] border border-[#14532D] bg-white text-sm font-semibold text-[#14532D] hover:bg-[#EAF5E9]"
          >
            <Truck className="h-4 w-4" aria-hidden="true" />
            <span>{language === 'hi' ? 'पूल्ड डिस्पैच (P1)' : 'Pooled Dispatch Planner'}</span>
          </Link>
        </div>

        {/* Queue Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[#DFE7DD] pb-3">
          {[
            { id: 'expected' as const, label: `Expected / Inspection (${expectedOrders.length})` },
            { id: 'ready' as const, label: `Ready for Dispatch (${readyOrders.length})` },
            { id: 'delivery' as const, label: `Out / Delivered (${deliveryOrders.length})` },
            { id: 'completed' as const, label: `Settled (Demo) (${completedOrders.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[42px] px-4 rounded-[8px] text-sm font-semibold cursor-pointer ${
                tab === t.id
                  ? 'bg-[#14532D] text-white'
                  : 'bg-white border border-[#DFE7DD] text-[#18221B]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && <ErrorState message={error} onRetry={loadData} language={language} />}

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : activeList.length === 0 ? (
          <EmptyState
            title="No orders in this queue"
            description="Orders move automatically across queues as inspection, dispatch, and delivery are recorded."
          />
        ) : (
          <div className="space-y-3">
            {activeList.map((order) => (
              <article
                key={order.id}
                className="fg-card p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#14532D] tabular-nums">
                      {order.id}
                    </span>
                    <h2 className="text-lg font-bold text-[#18221B]">
                      {getCropLabel(order.cropCode, order.cropName, order.cropNameHi, language)} ·{' '}
                      {formatWeight(order.billableWeightG, language)}
                    </h2>
                    <span className="rounded-[6px] bg-[#F8FAF7] border border-[#DFE7DD] px-2 py-0.5 text-xs font-semibold">
                      {order.stage}
                    </span>
                  </div>
                  <p className="text-sm text-[#66736A]">
                    Farmer: <strong className="text-[#18221B]">{order.farmerName}</strong> → Buyer:{' '}
                    <strong className="text-[#18221B]">{order.buyerName}</strong> ({order.buyerLocality})
                  </p>
                  <p className="text-xs text-[#66736A]">
                    Hub Arrival: {order.hubArrivalSchedule}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/orders/${order.id}`}
                    className="inline-flex items-center min-h-[44px] px-3.5 rounded-[8px] border border-[#DFE7DD] bg-white text-sm font-semibold text-[#18221B] hover:border-[#14532D]"
                  >
                    View Order
                  </Link>

                  {(order.stage === 'AWAITING_HUB' || order.stage === 'RECEIVED_AT_HUB') && (
                    <PrimaryButton type="button" onClick={() => openInspect(order)}>
                      <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Receive & Inspect</span>
                    </PrimaryButton>
                  )}

                  {order.stage === 'READY_FOR_DISPATCH' && (
                    <PrimaryButton
                      type="button"
                      onClick={() => {
                        setDispatchingOrder(order);
                        setSelectedVehicleId('veh-three-wheeler');
                        setDriverNote('');
                        setDispatchError('');
                      }}
                    >
                      <Truck className="h-4 w-4" aria-hidden="true" />
                      <span>Dispatch Order</span>
                    </PrimaryButton>
                  )}

                  {order.stage === 'OUT_FOR_DELIVERY' && (
                    <PrimaryButton
                      type="button"
                      onClick={() => {
                        setDeliveringOrder(order);
                        setRecipientAck(order.buyerName);
                      }}
                    >
                      <PackageCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Record Delivery</span>
                    </PrimaryButton>
                  )}

                  {order.stage === 'DELIVERED' && (
                    <PrimaryButton
                      type="button"
                      onClick={() => handleRecordSettlement(order.id)}
                    >
                      <DollarSign className="h-4 w-4" aria-hidden="true" />
                      <span>Record Simulated Settlement (Demo)</span>
                    </PrimaryButton>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Receive & Quality Inspection Modal */}
      <AccessibleDialog
        open={Boolean(inspectingOrder)}
        onClose={() => setInspectingOrder(null)}
        title={`Receive & Inspect — ${inspectingOrder?.id || ''}`}
        maxWidthClass="max-w-xl"
      >
        {inspectingOrder && (
          <form onSubmit={handleApproveInspection} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="insp-received" className="block text-xs font-semibold text-[#18221B] mb-1">
                  Received Weight (kg)
                </label>
                <input
                  id="insp-received"
                  type="number"
                  step="0.001"
                  min="0"
                  value={receivedKg}
                  onChange={(e) => setReceivedKg(e.target.value)}
                  className="w-full min-h-[44px] rounded-[8px] border border-[#DFE7DD] px-3 py-2 text-base tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="insp-rejected" className="block text-xs font-semibold text-[#18221B] mb-1">
                  Rejected Weight (kg)
                </label>
                <input
                  id="insp-rejected"
                  type="number"
                  step="0.001"
                  min="0"
                  value={rejectedKg}
                  onChange={(e) => setRejectedKg(e.target.value)}
                  className="w-full min-h-[44px] rounded-[8px] border border-[#DFE7DD] px-3 py-2 text-base tabular-nums"
                />
              </div>
              <div>
                <span className="block text-xs font-semibold text-[#18221B] mb-1">
                  Accepted Weight (Auto)
                </span>
                <div
                  className={`min-h-[44px] rounded-[8px] border px-3 py-2 flex items-center font-bold tabular-nums ${
                    liveWeightCheck?.valid
                      ? 'bg-[#EAF5E9] border-[#15803D] text-[#15803D]'
                      : 'bg-[#FEF2F2] border-[#B91C1C] text-[#B91C1C]'
                  }`}
                >
                  {liveWeightCheck?.valid && liveWeightCheck.acceptedWeightG !== undefined
                    ? `${liveWeightCheck.acceptedWeightG / 1000} kg`
                    : 'Invalid'}
                </div>
              </div>
            </div>

            {liveWeightCheck && !liveWeightCheck.valid && (
              <p className="text-xs font-semibold text-[#B91C1C]" role="alert">
                {liveWeightCheck.error}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="insp-freshness" className="block text-xs font-semibold text-[#18221B] mb-1">
                  Freshness
                </label>
                <select
                  id="insp-freshness"
                  value={freshness}
                  onChange={(e) => setFreshness(e.target.value as InspectionRecord['freshness'])}
                  className="w-full min-h-[44px] rounded-[8px] border border-[#DFE7DD] bg-white px-3 py-2 text-sm"
                >
                  <option value="Fresh">Fresh</option>
                  <option value="Moderate">Moderate</option>
                  <option value="Fair">Fair</option>
                </select>
              </div>
              <div>
                <label htmlFor="insp-damage" className="block text-xs font-semibold text-[#18221B] mb-1">
                  Visible Damage
                </label>
                <select
                  id="insp-damage"
                  value={damage}
                  onChange={(e) => setDamage(e.target.value as InspectionRecord['damage'])}
                  className="w-full min-h-[44px] rounded-[8px] border border-[#DFE7DD] bg-white px-3 py-2 text-sm"
                >
                  <option value="None">None</option>
                  <option value="Minor bruising">Minor bruising</option>
                  <option value="Sprouting/Moisture">Sprouting/Moisture</option>
                </select>
              </div>
              <div>
                <label htmlFor="insp-grade" className="block text-xs font-semibold text-[#18221B] mb-1">
                  Grade
                </label>
                <select
                  id="insp-grade"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value as InspectionRecord['grade'])}
                  className="w-full min-h-[44px] rounded-[8px] border border-[#DFE7DD] bg-white px-3 py-2 text-sm"
                >
                  <option value="Grade A">Grade A</option>
                  <option value="Grade B">Grade B</option>
                  <option value="Mixed">Mixed</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="insp-notes" className="text-xs font-semibold text-[#18221B]">
                  Inspector Observations
                </label>
                <SecondaryButton
                  type="button"
                  onClick={handleAiDraft}
                  loading={draftingAi}
                  className="min-h-[36px] px-3 py-1 text-xs"
                >
                  Draft Observations with AI (Groq Demo)
                </SecondaryButton>
              </div>
              <p className="text-[11px] text-[#66736A]">
                AI assists with visible defect notes only. Photos cannot verify pesticide residues, chemical contamination, or complete food safety.
              </p>
              <textarea
                id="insp-notes"
                rows={3}
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Enter physical inspection observations..."
                className="w-full rounded-[8px] border border-[#DFE7DD] p-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="insp-name" className="block text-xs font-semibold text-[#18221B] mb-1">
                Inspector Name (Human Approval Required)
              </label>
              <input
                id="insp-name"
                type="text"
                required
                value={inspectorName}
                onChange={(e) => setInspectorName(e.target.value)}
                className="w-full min-h-[44px] rounded-[8px] border border-[#DFE7DD] px-3 py-2 text-sm"
              />
            </div>

            {inspectError && <ErrorState message={inspectError} language={language} />}

            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" onClick={() => setInspectingOrder(null)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" loading={submittingInspect}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Approve Inspection & Update Order</span>
              </PrimaryButton>
            </div>
          </form>
        )}
      </AccessibleDialog>

      {/* Basic Single-Order Dispatch Modal */}
      <AccessibleDialog
        open={Boolean(dispatchingOrder)}
        onClose={() => setDispatchingOrder(null)}
        title={`Dispatch Order ${dispatchingOrder?.id || ''}`}
      >
        {dispatchingOrder && (
          <div className="space-y-4">
            <p className="text-sm text-[#18221B]">
              Order Load: <strong>{formatWeight(dispatchingOrder.billableWeightG, language)}</strong> →{' '}
              {dispatchingOrder.deliveryAddress}
            </p>
            <div>
              <label htmlFor="single-veh" className="block text-sm font-semibold text-[#18221B] mb-1.5">
                Select Vehicle
              </label>
              <select
                id="single-veh"
                value={selectedVehicleId}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                className="w-full min-h-[48px] rounded-[8px] border border-[#DFE7DD] bg-white px-3 py-2 text-sm"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} — Capacity {v.capacityG / 1000} kg (Sample freight {formatINR(v.sampleFreightPaise)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="single-driver-note" className="block text-sm font-semibold text-[#18221B] mb-1.5">
                Driver / Dispatch Note
              </label>
              <input
                id="single-driver-note"
                type="text"
                value={driverNote}
                onChange={(e) => setDriverNote(e.target.value)}
                placeholder="e.g., Afternoon slot 4-6 PM"
                className="w-full min-h-[48px] rounded-[8px] border border-[#DFE7DD] px-3 py-2 text-sm"
              />
            </div>
            {dispatchError && (
              <div className="flex items-start gap-2 rounded-[8px] border border-[#B91C1C] bg-[#FEF2F2] p-3 text-sm text-[#B91C1C]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{dispatchError}</span>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setDispatchingOrder(null)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="button" onClick={handleSingleDispatch} loading={submittingDispatch}>
                Confirm Dispatch
              </PrimaryButton>
            </div>
          </div>
        )}
      </AccessibleDialog>

      {/* Delivery Acknowledgement Modal */}
      <AccessibleDialog
        open={Boolean(deliveringOrder)}
        onClose={() => setDeliveringOrder(null)}
        title={`Record Delivery — ${deliveringOrder?.id || ''}`}
      >
        {deliveringOrder && (
          <form onSubmit={handleMarkDelivered} className="space-y-4">
            <div>
              <label htmlFor="deliv-ack" className="block text-sm font-semibold text-[#18221B] mb-1.5">
                Recipient Acknowledgement Name
              </label>
              <input
                id="deliv-ack"
                type="text"
                required
                value={recipientAck}
                onChange={(e) => setRecipientAck(e.target.value)}
                placeholder="e.g., Green Valley Society Manager"
                className="w-full min-h-[48px] rounded-[8px] border border-[#DFE7DD] px-3 py-2 text-base"
              />
            </div>
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setDeliveringOrder(null)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" loading={submittingDelivery}>
                Mark Delivered
              </PrimaryButton>
            </div>
          </form>
        )}
      </AccessibleDialog>
    </HubShell>
  );
}
