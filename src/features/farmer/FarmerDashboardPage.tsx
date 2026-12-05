import { useEffect, useState } from 'react';
import { ArrowRight, MapPin, Mic, Plus, Store, AlertTriangle } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { AppShell } from '../../app/AppShell';
import { BRAND_ASSETS, CROP_CATALOG, getCropImage, getCropLabel } from '../../assets/cropAssets';
import { AccessibleDialog } from '../../components/AccessibleDialog';
import { PrimaryButton } from '../../components/Buttons';
import { CompactMilestoneBar } from '../../components/OrderProgressTimeline';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/States';
import { formatRate, formatWeight } from '../../domain/money';
import type { CropCode, Hub, Order, Requirement } from '../../domain/types';
import { formatRelativeDateLabel } from '../../locales/copy';
import { services } from '../../services';

export function FarmerDashboardPage() {
  const { user, language, businessDate, storeTick } = useApp();
  const navigate = useNavigate();

  const [cropFilter, setCropFilter] = useState<CropCode | 'all'>('all');
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [hub, setHub] = useState<Hub | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hubModalOpen, setHubModalOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [reqs, orders, hubInfo] = await Promise.all([
        services.requirements.listRequirements({ cropCode: cropFilter }),
        services.orders.listOrders(),
        services.hub.getAssignedHub(),
      ]);
      setRequirements(reqs);
      const current = orders.find((o) => o.stage !== 'PAYMENT_SETTLED') || orders[0] || null;
      setActiveOrder(current);
      setHub(hubInfo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [cropFilter, storeTick]);

  const handleOfferClick = async (reqId: string) => {
    try {
      const deal = await services.deals.createOrGetDeal({ requirementId: reqId });
      navigate(`/deal/${deal.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open negotiation.');
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Compact Forest Green Hero Action Strip */}
        <section className="overflow-hidden rounded-[12px] bg-[#14532D] text-white">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 p-5 sm:p-7 space-y-4">
              <div>
                <p className="text-sm font-semibold text-[#EAF5E9]">
                  {language === 'hi'
                    ? `नमस्ते, ${user?.nameHi || 'राजेश जी'}`
                    : `Namaste, ${user?.name || 'Rajesh Ji'}`}
                </p>
                <h1 className="mt-1 text-[28px] sm:text-[34px] font-bold leading-tight">
                  {language === 'hi' ? 'आज क्या बेचना है?' : 'What would you like to sell today?'}
                </h1>
                <p className="mt-1.5 text-sm sm:text-base text-[#EAF5E9]/90 max-w-lg">
                  {language === 'hi'
                    ? 'सीधे खरीदारों से जुड़ें और अपनी फसल सही दाम पर बेचें।'
                    : 'Connect directly with Patna bulk buyers and sell at a fair, transparent price.'}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <PrimaryButton
                  variant="harvest"
                  onClick={() => navigate('/farmer/sell')}
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                  <span>{language === 'hi' ? 'फसल बेचें' : 'List Produce'}</span>
                </PrimaryButton>
                <button
                  type="button"
                  onClick={() => navigate('/farmer/sell?mode=voice')}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-[10px] bg-white text-[#18221B] font-semibold hover:bg-[#F8FAF7] cursor-pointer"
                >
                  <Mic className="h-5 w-5 text-[#14532D]" aria-hidden="true" />
                  <span>{language === 'hi' ? 'बोलकर बेचें' : 'Sell by Voice'}</span>
                </button>
              </div>
            </div>

            <div className="hidden lg:block lg:col-span-5 h-full min-h-[220px] relative">
              <img
                src={BRAND_ASSETS.farmerHero}
                alt={
                  language === 'hi'
                    ? 'खेत में चुकंदर की फसल संभालती भारतीय किसान'
                    : 'Indian farmer tending beet greens in a field'
                }
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover object-[center_45%] max-h-[240px]"
              />
            </div>
          </div>
        </section>

        {error && <ErrorState message={error} onRetry={loadData} language={language} />}

        {/* Main 8/4 Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 cols: Buyer Demand */}
          <section className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#18221B]">
                  {language === 'hi' ? 'खरीदारों की मांग' : 'Buyer Requirements'}
                </h2>
                <p className="text-sm text-[#66736A]">
                  {language === 'hi'
                    ? 'अपनी फसल के लिए सीधे खरीदार खोजें'
                    : 'Direct bulk demand from Patna buyers'}
                </p>
              </div>
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#14532D] hover:underline shrink-0"
              >
                <span>{language === 'hi' ? 'सभी देखें' : 'View all'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {/* Crop Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCropFilter('all')}
                className={`inline-flex items-center gap-2 min-h-[48px] px-4 rounded-full border text-sm font-semibold whitespace-nowrap cursor-pointer ${
                  cropFilter === 'all'
                    ? 'bg-[#EAF5E9] border-[#14532D] text-[#14532D]'
                    : 'bg-white border-[#DFE7DD] text-[#18221B]'
                }`}
              >
                <span>{language === 'hi' ? 'सभी' : 'All'}</span>
              </button>
              {CROP_CATALOG.map((crop) => {
                const active = cropFilter === crop.code;
                return (
                  <button
                    key={crop.code}
                    type="button"
                    onClick={() => setCropFilter(crop.code)}
                    className={`inline-flex items-center gap-2 min-h-[48px] pl-2 pr-4 rounded-full border text-sm font-semibold whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#EAF5E9] border-[#14532D] text-[#14532D]'
                        : 'bg-white border-[#DFE7DD] text-[#18221B]'
                    }`}
                  >
                    <img
                      src={crop.image}
                      alt=""
                      className="h-7 w-7 rounded-full object-cover"
                    />
                    <span>{language === 'hi' ? crop.nameHi : crop.nameEn}</span>
                  </button>
                );
              })}
            </div>

            {loading ? (
              <LoadingSkeleton rows={3} />
            ) : requirements.length === 0 ? (
              <EmptyState
                title={
                  language === 'hi'
                    ? 'अभी इस फसल के लिए कोई मांग नहीं है।'
                    : 'No open buyer requirements for this crop.'
                }
                description={
                  language === 'hi'
                    ? 'आप अपनी फसल लिस्ट कर सकते हैं ताकि खरीदार आपसे संपर्क करें।'
                    : 'You can list your produce so interested buyers can send offers.'
                }
                actionLabel={language === 'hi' ? 'अपनी फसल लिस्ट करें' : 'List Your Produce'}
                onAction={() => navigate('/farmer/sell')}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {requirements.slice(0, 6).map((req) => (
                  <article key={req.id} className="fg-card-interactive overflow-hidden flex flex-col">
                    <div className="h-40 w-full overflow-hidden bg-[#F8FAF7]">
                      <img
                        src={getCropImage(req.cropCode)}
                        alt={getCropLabel(req.cropCode, req.cropName, req.cropNameHi, language)}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <h3 className="text-lg font-bold text-[#18221B]">
                          {getCropLabel(req.cropCode, req.cropName, req.cropNameHi, language)}
                        </h3>
                        <p className="text-sm font-semibold text-[#18221B]">
                          {formatWeight(req.remainingWeightG, language)}{' '}
                          {language === 'hi' ? 'चाहिए' : 'needed'}
                        </p>
                        <p className="text-xs text-[#66736A]">
                          {req.buyerName} · {language === 'hi' ? req.localityHi : req.locality}
                        </p>
                        <p className="text-xs text-[#66736A]">
                          {language === 'hi' ? 'डिलीवरी:' : 'Needed:'}{' '}
                          {formatRelativeDateLabel(req.deliveryDate, businessDate, language)}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#DFE7DD] space-y-2.5">
                        <div className="text-[22px] font-bold text-[#14532D] tabular-nums">
                          {formatRate(req.targetRatePaisePerKg, language)}
                        </div>
                        <PrimaryButton
                          type="button"
                          fullWidth
                          onClick={() => handleOfferClick(req.id)}
                        >
                          <span>{language === 'hi' ? 'ऑफर दें' : 'Make Offer'}</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </PrimaryButton>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Right 4 cols: Active Order & Nearest Hub */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Active Order */}
            <div className="fg-card p-4 sm:p-5 space-y-3">
              <h2 className="text-lg font-bold text-[#18221B]">
                {language === 'hi' ? 'चालू ऑर्डर' : 'Active Order'}
              </h2>

              {activeOrder ? (
                <div className="space-y-3">
                  <div className="text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-[#66736A]">{language === 'hi' ? 'ऑर्डर ID' : 'Order ID'}</span>
                      <span className="font-bold text-[#18221B] tabular-nums">{activeOrder.id}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#66736A]">{language === 'hi' ? 'खरीदार' : 'Buyer'}</span>
                      <span className="font-semibold text-[#18221B]">{activeOrder.buyerName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#66736A]">{language === 'hi' ? 'फसल व मात्रा' : 'Produce'}</span>
                      <span className="font-semibold text-[#18221B]">
                        {getCropLabel(activeOrder.cropCode, activeOrder.cropName, activeOrder.cropNameHi, language)}{' '}
                        · {formatWeight(activeOrder.billableWeightG, language)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#66736A]">{language === 'hi' ? 'तय भाव' : 'Rate'}</span>
                      <span className="font-bold text-[#14532D] tabular-nums">
                        {formatRate(activeOrder.ratePaisePerKg, language)}
                      </span>
                    </div>
                  </div>

                  {activeOrder.stage === 'AWAITING_HUB' && (
                    <div className="rounded-[8px] bg-[#FEF3C7] border border-[#B45309]/30 px-3 py-2 text-xs font-semibold text-[#18221B] flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        {language === 'hi'
                          ? 'कल सुबह 10 बजे तक FarmGate Hub तक पहुँचाना है।'
                          : 'Deliver to FarmGate Hub by tomorrow 10:00 AM.'}
                      </span>
                    </div>
                  )}

                  <CompactMilestoneBar stage={activeOrder.stage} language={language} />

                  <PrimaryButton
                    type="button"
                    fullWidth
                    onClick={() => navigate(`/orders/${activeOrder.id}`)}
                  >
                    <span>{language === 'hi' ? 'ऑर्डर देखें' : 'View Order'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </PrimaryButton>

                  <p className="text-xs text-[#66736A]">
                    {language === 'hi'
                      ? 'नोट: आपको अपनी फसल खुद Hub तक ले जानी है।'
                      : 'Note: Farm-to-hub transport is arranged by the farmer.'}
                  </p>
                </div>
              ) : (
                <div className="text-sm text-[#66736A] space-y-2">
                  <p>
                    {language === 'hi'
                      ? 'अभी कोई चालू ऑर्डर नहीं है। किसी खरीदार को ऑफर दें या अपनी फसल लिस्ट करें।'
                      : 'No active orders yet. Send an offer to a buyer or list your produce.'}
                  </p>
                </div>
              )}
            </div>

            {/* Nearest FarmGate Hub */}
            {hub && (
              <div className="fg-card p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Store className="h-5 w-5 text-[#14532D]" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-[#18221B]">
                    {language === 'hi' ? 'नज़दीकी FarmGate Hub' : 'Nearest FarmGate Hub'}
                  </h2>
                </div>
                <div className="overflow-hidden rounded-[8px] border border-[#DFE7DD]">
                  <img
                    src={BRAND_ASSETS.hubExterior}
                    alt={
                      language === 'hi'
                        ? 'भारत का सब्ज़ी बाज़ार — उदाहरण के लिए'
                        : 'Indian produce market — illustrative photo'
                    }
                    loading="lazy"
                    decoding="async"
                    className="aspect-[16/8] w-full object-cover"
                  />
                </div>
                <p className="text-xs text-[#66736A]">
                  {language === 'hi' ? 'बाज़ार की उदाहरणात्मक तस्वीर' : 'Illustrative market photo'}
                </p>
                <div className="text-sm space-y-1">
                  <p className="font-bold text-[#18221B]">
                    {language === 'hi' ? hub.nameHi : hub.name}
                  </p>
                  <p className="text-xs text-[#66736A] flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
                    <span>
                      {hub.distanceKm} {language === 'hi' ? 'किमी · तौल व गुणवत्ता जाँच यहीं होगी' : 'km · Weighing & quality check here'}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHubModalOpen(true)}
                  className="w-full min-h-[44px] rounded-[8px] border border-[#DFE7DD] bg-white text-sm font-semibold text-[#14532D] hover:border-[#14532D] cursor-pointer"
                >
                  {language === 'hi' ? 'Hub विवरण देखें' : 'View Hub Details'}
                </button>
              </div>
            )}
          </aside>
        </div>
      </div>

      <AccessibleDialog
        open={hubModalOpen}
        onClose={() => setHubModalOpen(false)}
        title={language === 'hi' ? 'FarmGate Hub विवरण' : 'FarmGate Hub Details'}
      >
        {hub && (
          <div className="space-y-3 text-sm text-[#18221B]">
            <p className="font-bold">{language === 'hi' ? hub.nameHi : hub.name}</p>
            <p>{language === 'hi' ? hub.addressHi : hub.address}</p>
            <p>
              <strong>{language === 'hi' ? 'समय:' : 'Hours:'}</strong>{' '}
              {language === 'hi' ? hub.operatingHoursHi : hub.operatingHours}
            </p>
            <p className="text-xs text-[#66736A]">
              {language === 'hi'
                ? 'किसान फसल को हब तक लाते हैं। हब से खरीदार तक डिलीवरी FarmGate करता है।'
                : 'Farmers bring produce to the hub. FarmGate handles hub-to-buyer delivery.'}
            </p>
          </div>
        )}
      </AccessibleDialog>
    </AppShell>
  );
}
