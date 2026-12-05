import { useEffect, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { AppShell } from '../../app/AppShell';
import { CROP_CATALOG, getCropImage, getCropLabel } from '../../assets/cropAssets';
import { PrimaryButton } from '../../components/Buttons';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/States';
import { formatRate, formatWeight } from '../../domain/money';
import type { CropCode, Listing, Requirement } from '../../domain/types';
import { formatRelativeDateLabel } from '../../locales/copy';
import { services } from '../../services';

export function MarketplacePage() {
  const { user, language, businessDate, storeTick } = useApp();
  const navigate = useNavigate();

  const isFarmer = user?.role === 'farmer';
  const [viewMode, setViewMode] = useState<'demand' | 'supply'>(isFarmer ? 'demand' : 'supply');
  const [cropFilter, setCropFilter] = useState<CropCode | 'all'>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'price_desc' | 'price_asc' | 'weight_desc'>('newest');

  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setViewMode(user?.role === 'farmer' ? 'demand' : 'supply');
  }, [user?.role]);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [reqs, lists] = await Promise.all([
        services.requirements.listRequirements({ cropCode: cropFilter, search, sortBy }),
        services.listings.listListings({ cropCode: cropFilter, search, sortBy }),
      ]);
      setRequirements(reqs);
      setListings(lists);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load marketplace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [cropFilter, search, sortBy, storeTick]);

  const openNegotiation = async (opts: { listingId?: string; requirementId?: string }) => {
    try {
      const deal = await services.deals.createOrGetDeal(opts);
      navigate(`/deal/${deal.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start negotiation.');
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#18221B]">
              {language === 'hi' ? 'FarmGate बाज़ार' : 'FarmGate Marketplace'}
            </h1>
            <p className="text-sm text-[#66736A]">
              {viewMode === 'demand'
                ? language === 'hi'
                  ? 'पटना के खरीदारों की थोक मांग'
                  : 'Active bulk buyer requirements in Patna'
                : language === 'hi'
                  ? 'पटना के किसानों की उपलब्ध फसलें'
                  : 'Available farmer produce ready for direct negotiation'}
            </p>
          </div>

          <div className="inline-flex rounded-[8px] border border-[#DFE7DD] bg-white p-1 self-start">
            <button
              type="button"
              onClick={() => setViewMode('demand')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-[6px] text-sm font-semibold cursor-pointer ${
                viewMode === 'demand'
                  ? 'bg-[#14532D] text-white'
                  : 'text-[#66736A] hover:text-[#18221B]'
              }`}
            >
              {language === 'hi' ? 'खरीदारों की मांग' : 'Buyer Requirements'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('supply')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-[6px] text-sm font-semibold cursor-pointer ${
                viewMode === 'supply'
                  ? 'bg-[#14532D] text-white'
                  : 'text-[#66736A] hover:text-[#18221B]'
              }`}
            >
              {language === 'hi' ? 'उपलब्ध फसलें' : 'Available Produce'}
            </button>
          </div>
        </div>

        {/* Filter & Sort Controls */}
        <div className="fg-card p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="h-4 w-4 text-[#66736A] absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  language === 'hi' ? 'फसल, जगह या नाम खोजें...' : 'Search crop, locality, or name...'
                }
                aria-label="Search marketplace"
                className="w-full min-h-[48px] rounded-[8px] border border-[#DFE7DD] bg-white pl-10 pr-3.5 py-2 text-base text-[#18221B]"
              />
            </div>

            <select
              aria-label="Sort listings"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="min-h-[48px] rounded-[8px] border border-[#DFE7DD] bg-white px-3.5 py-2 text-sm font-semibold text-[#18221B]"
            >
              <option value="newest">{language === 'hi' ? 'नया पहले' : 'Newest first'}</option>
              <option value="price_desc">{language === 'hi' ? 'भाव: अधिक से कम' : 'Price: High to Low'}</option>
              <option value="price_asc">{language === 'hi' ? 'भाव: कम से अधिक' : 'Price: Low to High'}</option>
              <option value="weight_desc">{language === 'hi' ? 'मात्रा: अधिक से कम' : 'Quantity: High to Low'}</option>
            </select>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCropFilter('all')}
              className={`min-h-[44px] px-4 rounded-full border text-sm font-semibold whitespace-nowrap cursor-pointer ${
                cropFilter === 'all'
                  ? 'bg-[#EAF5E9] border-[#14532D] text-[#14532D]'
                  : 'bg-white border-[#DFE7DD] text-[#18221B]'
              }`}
            >
              {language === 'hi' ? 'सभी' : 'All'}
            </button>
            {CROP_CATALOG.map((crop) => (
              <button
                key={crop.code}
                type="button"
                onClick={() => setCropFilter(crop.code)}
                className={`inline-flex items-center gap-2 min-h-[44px] pl-2 pr-4 rounded-full border text-sm font-semibold whitespace-nowrap cursor-pointer ${
                  cropFilter === crop.code
                    ? 'bg-[#EAF5E9] border-[#14532D] text-[#14532D]'
                    : 'bg-white border-[#DFE7DD] text-[#18221B]'
                }`}
              >
                <img src={crop.image} alt="" className="h-7 w-7 rounded-full object-cover" />
                <span>{language === 'hi' ? crop.nameHi : crop.nameEn}</span>
              </button>
            ))}
          </div>
        </div>

        {error && <ErrorState message={error} onRetry={loadData} language={language} />}

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : viewMode === 'demand' ? (
          requirements.length === 0 ? (
            <EmptyState
              title={language === 'hi' ? 'कोई मांग नहीं मिली' : 'No matching requirements'}
              description={
                language === 'hi'
                  ? 'फ़िल्टर बदलकर देखें या अपनी फसल लिस्ट करें।'
                  : 'Try clearing filters or list your produce directly.'
              }
              actionLabel={language === 'hi' ? 'सभी दिखाएँ' : 'Show All'}
              onAction={() => {
                setCropFilter('all');
                setSearch('');
              }}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {requirements.map((req) => (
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
                    <div className="space-y-1">
                      <h2 className="text-lg font-bold text-[#18221B]">
                        {getCropLabel(req.cropCode, req.cropName, req.cropNameHi, language)}
                      </h2>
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
                      {isFarmer ? (
                        <PrimaryButton
                          type="button"
                          fullWidth
                          onClick={() => openNegotiation({ requirementId: req.id })}
                        >
                          <span>{language === 'hi' ? 'ऑफर दें' : 'Make Offer'}</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </PrimaryButton>
                      ) : (
                        <span className="block text-xs font-semibold text-[#66736A]">
                          {language === 'hi' ? 'खरीदार की मांग' : 'Active Buyer Requirement'}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : listings.length === 0 ? (
          <EmptyState
            title={language === 'hi' ? 'कोई उपलब्ध फसल नहीं मिली' : 'No matching produce'}
            description={
              language === 'hi'
                ? 'फ़िल्टर बदलकर देखें।'
                : 'Try another crop filter or post a buyer requirement.'
            }
            actionLabel={language === 'hi' ? 'सभी दिखाएँ' : 'Show All'}
            onAction={() => {
              setCropFilter('all');
              setSearch('');
            }}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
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
                    <h2 className="text-lg font-bold text-[#18221B]">
                      {getCropLabel(item.cropCode, item.cropName, item.cropNameHi, language)}
                    </h2>
                    <p className="text-sm font-semibold text-[#18221B]">
                      {formatWeight(item.remainingWeightG, language)}{' '}
                      {language === 'hi' ? 'उपलब्ध' : 'available'}
                    </p>
                    <p className="text-xs text-[#66736A]">
                      {language === 'hi' ? item.farmerNameHi : item.farmerName} ·{' '}
                      {language === 'hi' ? item.localityHi : item.locality}
                    </p>
                    <p className="text-xs text-[#66736A]">
                      {language === 'hi' ? 'उपलब्ध:' : 'From:'}{' '}
                      {formatRelativeDateLabel(item.availableDate, businessDate, language)}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#DFE7DD] space-y-2.5">
                    <div className="text-[22px] font-bold text-[#14532D] tabular-nums">
                      {formatRate(item.ratePaisePerKg, language)}
                    </div>
                    {!isFarmer ? (
                      <PrimaryButton
                        type="button"
                        fullWidth
                        onClick={() => openNegotiation({ listingId: item.id })}
                      >
                        <span>{language === 'hi' ? 'खरीदने का प्रस्ताव दें' : 'Make Offer'}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </PrimaryButton>
                    ) : (
                      <span className="block text-xs font-semibold text-[#66736A]">
                        {language === 'hi' ? 'किसान की फसल' : 'Farmer Listing'}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
