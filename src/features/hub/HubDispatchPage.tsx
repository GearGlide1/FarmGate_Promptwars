import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Truck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { HubShell } from '../../app/HubShell';
import { getCropLabel } from '../../assets/cropAssets';
import { PrimaryButton } from '../../components/Buttons';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/States';
import { allocatePooledFreightPaise, formatINR, formatWeight } from '../../domain/money';
import type { Order, VehicleOption } from '../../domain/types';
import { services } from '../../services';

export function HubDispatchPage() {
  const { language, storeTick, showTransactionFeedback } = useApp();
  const navigate = useNavigate();

  const [readyOrders, setReadyOrders] = useState<Order[]>([]);
  const [vehicles, setVehicles] = useState<VehicleOption[]>([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState('veh-three-wheeler');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [orders, vehs] = await Promise.all([
        services.hub.listHubOrders(),
        services.hub.getVehicles(),
      ]);
      const ready = orders.filter((o) => o.stage === 'READY_FOR_DISPATCH');
      setReadyOrders(ready);
      setVehicles(vehs);
      setSelectedOrderIds(ready.slice(0, 1).map((o) => o.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dispatch data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [storeTick]);

  const toggleOrder = (id: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedOrders = readyOrders.filter((o) => selectedOrderIds.includes(o.id));
  const selectedWeightG = selectedOrders.reduce((acc, o) => acc + o.billableWeightG, 0);
  const vehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];
  const isOverCapacity = vehicle ? selectedWeightG > vehicle.capacityG : false;

  const freightAllocations = vehicle
    ? allocatePooledFreightPaise(
        selectedOrders.map((o) => ({ orderId: o.id, weightG: o.billableWeightG })),
        vehicle.sampleFreightPaise
      )
    : [];

  const handleDispatch = async () => {
    if (!vehicle) return;
    setSubmitting(true);
    setError('');
    try {
      const disp = await services.hub.dispatchOrders({
        orderIds: selectedOrderIds,
        vehicleId: vehicle.id,
        driverNote: 'Pooled dispatch from Phulwari Sharif Hub',
      });
      showTransactionFeedback({
        status: 'success',
        title: language === 'hi' ? 'डिस्पैच की पुष्टि हो गई' : 'Dispatch confirmed',
        message:
          language === 'hi'
            ? 'चुने गए ऑर्डर वाहन की क्षमता के अनुसार भेज दिए गए हैं।'
            : 'The selected orders have been dispatched within the vehicle capacity.',
        details: [
          { label: language === 'hi' ? 'डिस्पैच ID' : 'Dispatch ID', value: disp.id },
          {
            label: language === 'hi' ? 'ऑर्डर' : 'Orders',
            value: String(disp.orderIds.length),
          },
        ],
        primaryLabel: language === 'hi' ? 'हब डैशबोर्ड पर जाएँ' : 'Back to hub dashboard',
        secondaryLabel: language === 'hi' ? 'बाद में' : 'Stay here',
        onPrimary: () => navigate('/hub/dashboard'),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dispatch failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <HubShell>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#18221B]">
            {language === 'hi' ? 'डिस्पैच और साझा वाहन (P1)' : 'Pooled Dispatch & Vehicle Capacity'}
          </h1>
          <p className="text-sm text-[#66736A]">
            Select ready orders, verify vehicle capacity, and review simulated pooled freight allocation.
          </p>
        </div>

        {error && <ErrorState message={error} onRetry={loadData} language={language} />}

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : readyOrders.length === 0 ? (
          <EmptyState
            title="No orders ready for dispatch"
            description="Approve inspections in the Hub Dashboard first to release orders for dispatch."
            actionLabel="Go to Hub Dashboard"
            onAction={() => navigate('/hub/dashboard')}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 cols: Ready Orders */}
            <section className="lg:col-span-7 fg-card p-5 space-y-3">
              <h2 className="text-lg font-bold text-[#18221B]">Ready-to-Dispatch Orders</h2>
              <div className="space-y-2.5">
                {readyOrders.map((order) => {
                  const checked = selectedOrderIds.includes(order.id);
                  return (
                    <label
                      key={order.id}
                      className={`flex items-center justify-between gap-3 rounded-[10px] border p-3.5 cursor-pointer ${
                        checked
                          ? 'bg-[#EAF5E9] border-[#14532D]'
                          : 'bg-white border-[#DFE7DD]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOrder(order.id)}
                          className="h-5 w-5 accent-[#14532D]"
                        />
                        <div>
                          <div className="font-bold text-[#18221B]">
                            {order.id} · {getCropLabel(order.cropCode, order.cropName, order.cropNameHi, language)}
                          </div>
                          <div className="text-xs text-[#66736A]">
                            {order.buyerName} · {order.buyerLocality}
                          </div>
                        </div>
                      </div>
                      <span className="font-bold text-[#14532D] tabular-nums">
                        {formatWeight(order.billableWeightG, language)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Right 5 cols: Vehicle Allocator */}
            <aside className="lg:col-span-5 fg-card p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-[#14532D]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[#18221B]">Vehicle & Capacity Check</h2>
              </div>

              <div className="space-y-2">
                {vehicles.map((v) => {
                  const active = v.id === selectedVehicleId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVehicleId(v.id)}
                      className={`w-full flex items-center justify-between rounded-[10px] border p-3 text-left text-sm cursor-pointer ${
                        active
                          ? 'bg-[#EAF5E9] border-2 border-[#14532D]'
                          : 'bg-white border-[#DFE7DD]'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-[#18221B]">{v.name}</div>
                        <div className="text-xs text-[#66736A]">
                          Capacity: {v.capacityG / 1000} kg
                        </div>
                      </div>
                      <div className="text-right font-semibold text-[#14532D] tabular-nums">
                        {formatINR(v.sampleFreightPaise)}
                        <div className="text-[10px] text-[#66736A]">Sample quote</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {vehicle && (
                <div
                  className={`rounded-[10px] border p-3.5 text-sm ${
                    isOverCapacity
                      ? 'bg-[#FEF2F2] border-[#B91C1C] text-[#B91C1C]'
                      : 'bg-[#F8FAF7] border-[#DFE7DD] text-[#18221B]'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>Selected Load / Capacity</span>
                    <span className="tabular-nums">
                      {selectedWeightG / 1000} kg / {vehicle.capacityG / 1000} kg
                    </span>
                  </div>
                  {isOverCapacity ? (
                    <p className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Selected load exceeds vehicle capacity. Choose a larger vehicle or fewer orders.
                      </span>
                    </p>
                  ) : (
                    selectedOrders.length > 0 && (
                      <div className="mt-2.5 pt-2.5 border-t border-[#DFE7DD] space-y-1 text-xs">
                        <div className="font-semibold text-[#14532D]">
                          Simulated Route & Consolidation Estimate:
                        </div>
                        {freightAllocations.map((a) => (
                          <div key={a.orderId} className="flex justify-between tabular-nums">
                            <span>
                              {a.orderId} ({a.weightG / 1000} kg)
                            </span>
                            <span className="font-semibold">{formatINR(a.freightPaise)}</span>
                          </div>
                        ))}
                      </div>
                    )
                  )}
                </div>
              )}

              <PrimaryButton
                type="button"
                fullWidth
                loading={submitting}
                disabled={selectedOrders.length === 0 || isOverCapacity}
                onClick={handleDispatch}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Confirm Dispatch</span>
              </PrimaryButton>
            </aside>
          </div>
        )}
      </div>
    </HubShell>
  );
}
