import { useEffect, useState } from 'react';
import { ArrowRight, Plus, Store } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { AppShell } from '../../app/AppShell';
import { getCropImage, getCropLabel } from '../../assets/cropAssets';
import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { CompactMilestoneBar } from '../../components/OrderProgressTimeline';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/States';
import { formatINR, formatRate, formatWeight } from '../../domain/money';
import type { Listing, Order, Requirement } from '../../domain/types';
import { formatRelativeDateLabel } from '../../locales/copy';
import { services } from '../../services';

export function BuyerDashboardPage() {
  const { user, language, businessDate, storeTick } = useApp();
  const navigate = useNavigate();

  const [listings, setListings] = useState<Listing[]>([]);
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [avail, reqs, ords] = await Promise.all([
        services.listings.listListings(),
        services.requirements.listRequirements({ buyerId: user.id }),
        services.orders.listOrders(),
      ]);
      setListings(avail);
      setRequirements(reqs);
      setOrders(ords);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load buyer dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id, storeTick]);

  const handleMakeOffer = async (listingId: string) => {
    try {
      const deal = await services.deals.createOrGetDeal({ listingId });
      navigate(`/deal/${deal.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open negotiation.');
    }
  };

  const pendingOrder = orders.find((o) => o.stage !== 'PAYMENT_SETTLED') || orders[0] || null;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Clean Header Strip */}
        <section className="fg-card p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#14532D]">
              {user?.name || 'Green Valley Society'} · {user?.locality || 'Boring Road, Patna'}
            </p>
            <h1 className="text-2xl sm:text-[28px] font-bold text-[#18221B] mt-1">
              {language === 'hi'
                ? 'ताज़ी फसल। सीधे किसानों से।'
                : 'Fresh produce. Direct from farmers.'}
            </h1>
            <p className="text-sm text-[#66736A] mt-1">
              {language === 'hi'
                ? 'थोक मांग पोस्ट करें, सीधे भाव तय करें और FarmGate Hub से गुणवत्ता जाँच के साथ डिलीवरी पाएं।'
                : 'Post bulk requirements, negotiate directly, and receive hub-inspected produce.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <PrimaryButton onClick={() => navigate('/buyer/requirements/new')}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>{language === 'hi' ? 'मांग पोस्ट करें' : 'Post Requirement'}</span>
            </PrimaryButton>
            <SecondaryButton onClick={() => navigate('/marketplace')}>
              <Store className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
              <span>{language === 'hi' ? 'बाज़ार देखें' : 'Explore Produce'}</span>
            </SecondaryButton>
          </div>
        </section>

        {error && <ErrorState message={error} onRetry={loadData} language={language} />}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Cols: Available Produce */}
          <section className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#18221B]">
                {language === 'hi' ? 'उपलब्ध फसलें' : 'Available Produce'}
              </h2>
              <button
                type="button"
                onClick={() => navigate('/marketplace')}
                className="text-sm font-semibold text-[#14532D] hover:underline cursor-pointer"
              >
                {language === 'hi' ? 'सभी देखें →' : 'View all →'}
              </button>
            </div>

            {loading ? (
              <LoadingSkeleton rows={3} />
            ) : listings.length === 0 ? (
              <EmptyState
                title={language === 'hi' ? 'अभी कोई उपलब्ध फसल नहीं है' : 'No active farmer listings'}
                description={
                  language === 'hi'
                    ? 'अपनी मांग पोस्ट करें ताकि किसान आपसे संपर्क कर सकें।'
                    : 'Post your requirement so local farmers can send offers.'
                }
                actionLabel={language === 'hi' ? 'मांग पोस्ट करें' : 'Post Requirement'}
                onAction={() => navigate('/buyer/requirements/new')}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {listings.map((item) => (
                  <article key={item.id} className="fg-card-interactive overflow-hidden flex flex-col">
                    <div className="h-40 w-full overflow-hidden bg-[#F8FAF7]">
                      <img
                        src={item.photoUrl || getCropImage(item.cropCode)}
                        alt={getCropLabel(item.cropCode, item.cropName, item.cropNameHi, language)}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="text-lg font-bold text-[#18221B]">
                          {getCropLabel(item.cropCode, item.cropName, item.cropNameHi, language)}
                        </h3>
                        <p className="text-sm font-semibold text-[#18221B]">
                          {formatWeight(item.remainingWeightG, language)}{' '}
                          {language === 'hi' ? 'उपलब्ध' : 'available'}
                        </p>
                        <p className="text-xs text-[#66736A]">
                          {language === 'hi' ? item.farmerNameHi : item.farmerName} ·{' '}
                          {language === 'hi' ? item.localityHi : item.locality}
                        </p>
                        <p className="text-xs text-[#66736A]">
                          {language === 'hi' ? 'उपलब्ध:' : 'Available:'}{' '}
                          {formatRelativeDateLabel(item.availableDate, businessDate, language)}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-[#DFE7DD] space-y-2.5">
                        <div className="text-[22px] font-bold text-[#14532D] tabular-nums">
                          {formatRate(item.ratePaisePerKg, language)}
                        </div>
                        <PrimaryButton
                          type="button"
                          fullWidth
                          onClick={() => handleMakeOffer(item.id)}
                        >
                          <span>{language === 'hi' ? 'प्रस्ताव दें' : 'Make Offer'}</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </PrimaryButton>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Right 4 Cols: Active Requirements & Pending Order */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="fg-card p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#18221B]">
                  {language === 'hi' ? 'आपकी सक्रिय मांग' : 'Active Requirements'}
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/buyer/requirements')}
                  className="text-xs font-semibold text-[#14532D] hover:underline cursor-pointer"
                >
                  {language === 'hi' ? 'प्रबंधित करें' : 'Manage'}
                </button>
              </div>
              {requirements.length === 0 ? (
                <p className="text-sm text-[#66736A]">
                  {language === 'hi'
                    ? 'कोई सक्रिय मांग नहीं है।'
                    : 'No open requirements yet.'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {requirements.slice(0, 3).map((req) => (
                    <div
                      key={req.id}
                      className="rounded-[10px] border border-[#DFE7DD] bg-[#F8FAF7] p-3 text-sm space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold text-[#18221B]">
                        <span>{getCropLabel(req.cropCode, req.cropName, req.cropNameHi, language)}</span>
                        <span className="text-[#14532D] tabular-nums">
                          {formatRate(req.targetRatePaisePerKg, language)}
                        </span>
                      </div>
                      <p className="text-xs text-[#66736A]">
                        {formatWeight(req.remainingWeightG, language)} · {req.status}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="fg-card p-4 sm:p-5 space-y-3">
              <h2 className="text-lg font-bold text-[#18221B]">
                {language === 'hi' ? 'चालू ऑर्डर' : 'Pending Order'}
              </h2>
              {pendingOrder ? (
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#66736A]">Order ID</span>
                    <span className="font-bold text-[#18221B] tabular-nums">{pendingOrder.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#66736A]">Produce</span>
                    <span className="font-semibold text-[#18221B]">
                      {getCropLabel(pendingOrder.cropCode, pendingOrder.cropName, pendingOrder.cropNameHi, language)}{' '}
                      · {formatWeight(pendingOrder.billableWeightG, language)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#66736A]">Total Payable</span>
                    <span className="font-bold text-[#14532D] tabular-nums">
                      {formatINR(pendingOrder.buyerTotalPaise)}
                    </span>
                  </div>
                  <CompactMilestoneBar stage={pendingOrder.stage} language={language} />
                  <PrimaryButton
                    type="button"
                    fullWidth
                    onClick={() => navigate(`/orders/${pendingOrder.id}`)}
                  >
                    {language === 'hi' ? 'ऑर्डर ट्रैक करें' : 'Track Order'}
                  </PrimaryButton>
                </div>
              ) : (
                <p className="text-sm text-[#66736A]">
                  {language === 'hi'
                    ? 'अभी कोई चालू ऑर्डर नहीं है।'
                    : 'No confirmed orders yet. Make an offer on any produce listing.'}
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
