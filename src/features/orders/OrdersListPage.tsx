import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { AppShell } from '../../app/AppShell';
import { HubShell } from '../../app/HubShell';
import { getCropImage, getCropLabel } from '../../assets/cropAssets';
import { PrimaryButton } from '../../components/Buttons';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/States';
import { formatINR, formatRate, formatWeight } from '../../domain/money';
import { ORDER_STAGES } from '../../domain/orderLifecycle';
import type { Order } from '../../domain/types';
import { services } from '../../services';

export function OrdersListPage() {
  const { user, language, storeTick } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'active' | 'completed'>('active');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOrders = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await services.orders.listOrders();
      setOrders(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [user?.id, storeTick]);

  const filtered = orders.filter((o) =>
    tab === 'active' ? o.stage !== 'PAYMENT_SETTLED' : o.stage === 'PAYMENT_SETTLED'
  );

  const Shell = user?.role === 'hub' ? HubShell : AppShell;

  return (
    <Shell>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#18221B]">
            {language === 'hi' ? 'मेरे ऑर्डर' : 'Orders'}
          </h1>
          <p className="text-sm text-[#66736A]">
            {language === 'hi'
              ? 'पक्के किए गए ऑर्डर और उनकी ताज़ा स्थिति देखें'
              : 'Track confirmed orders across hub receiving, inspection, delivery, and settlement'}
          </p>
        </div>

        <div className="flex gap-2 border-b border-[#DFE7DD] pb-2">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`min-h-[42px] px-4 rounded-[8px] text-sm font-semibold cursor-pointer ${
              tab === 'active'
                ? 'bg-[#14532D] text-white'
                : 'bg-white border border-[#DFE7DD] text-[#18221B]'
            }`}
          >
            {language === 'hi' ? 'चालू ऑर्डर' : 'Active'}
          </button>
          <button
            type="button"
            onClick={() => setTab('completed')}
            className={`min-h-[42px] px-4 rounded-[8px] text-sm font-semibold cursor-pointer ${
              tab === 'completed'
                ? 'bg-[#14532D] text-white'
                : 'bg-white border border-[#DFE7DD] text-[#18221B]'
            }`}
          >
            {language === 'hi' ? 'पूरे हुए' : 'Completed'}
          </button>
        </div>

        {error && <ErrorState message={error} onRetry={loadOrders} language={language} />}

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={language === 'hi' ? 'कोई ऑर्डर नहीं मिला' : 'No orders in this tab'}
            description={
              language === 'hi'
                ? 'बाज़ार में प्रस्ताव स्वीकार करने और पुष्टि करने के बाद ऑर्डर यहाँ दिखेंगे।'
                : 'Confirmed orders appear here after both parties confirm a quote.'
            }
            actionLabel={
              user?.role === 'hub'
                ? language === 'hi'
                  ? 'Hub डैशबोर्ड'
                  : 'Go to Hub Dashboard'
                : language === 'hi'
                  ? 'बाज़ार देखें'
                  : 'Explore Marketplace'
            }
            onAction={() => navigate(user?.role === 'hub' ? '/hub/dashboard' : '/marketplace')}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((order) => {
              const stageInfo = ORDER_STAGES.find((s) => s.code === order.stage);
              return (
                <article
                  key={order.id}
                  className="fg-card p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={getCropImage(order.cropCode)}
                      alt={getCropLabel(order.cropCode, order.cropName, order.cropNameHi, language)}
                      className="h-16 w-20 rounded-[8px] object-cover shrink-0 border border-[#DFE7DD]"
                    />
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#14532D] tabular-nums">
                          {order.id}
                        </span>
                        <h2 className="text-lg font-bold text-[#18221B]">
                          {getCropLabel(order.cropCode, order.cropName, order.cropNameHi, language)} ·{' '}
                          {formatWeight(order.billableWeightG, language)}
                        </h2>
                      </div>
                      <p className="text-xs text-[#66736A]">
                        {order.farmerName} → {order.buyerName} ·{' '}
                        {formatRate(order.ratePaisePerKg, language)}
                      </p>
                      <p className="text-xs font-semibold text-[#18221B]">
                        {language === 'hi' ? stageInfo?.labelHi : stageInfo?.labelEn}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between md:justify-end gap-3">
                    <div className="text-left md:text-right">
                      <div className="text-xs text-[#66736A]">
                        {user?.role === 'farmer'
                          ? language === 'hi'
                            ? 'सकल फसल मूल्य'
                            : 'Gross Produce'
                          : language === 'hi'
                            ? 'कुल देय राशि'
                            : 'Buyer Total'}
                      </div>
                      <div className="text-lg font-bold text-[#14532D] tabular-nums">
                        {formatINR(
                          user?.role === 'farmer' ? order.produceValuePaise : order.buyerTotalPaise
                        )}
                      </div>
                    </div>
                    <PrimaryButton type="button" onClick={() => navigate(`/orders/${order.id}`)}>
                      <span>{language === 'hi' ? 'विवरण देखें' : 'View Details'}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </PrimaryButton>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </Shell>
  );
}
