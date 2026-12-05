import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Edit3, MoreHorizontal, Pause, Play, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { AppShell } from '../../app/AppShell';
import { getCropImage, getCropLabel } from '../../assets/cropAssets';
import { AccessibleDialog } from '../../components/AccessibleDialog';
import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { PriceInput, QuantityInput } from '../../components/FormFields';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/States';
import { formatRate, formatWeight } from '../../domain/money';
import type { Deal, Listing } from '../../domain/types';
import { formatRelativeDateLabel } from '../../locales/copy';
import { services } from '../../services';

export function FarmerListingsPage() {
  const {
    user,
    language,
    businessDate,
    storeTick,
    notify,
    transactionFeedback,
    showTransactionFeedback,
  } = useApp();
  const navigate = useNavigate();
  const seenOfferIds = useRef(new Set<string>());
  const initializedOffers = useRef(false);

  const [tab, setTab] = useState<'active' | 'inactive'>('active');
  const [listings, setListings] = useState<Listing[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState<Listing | null>(null);
  const [editWeight, setEditWeight] = useState('');
  const [editRate, setEditRate] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [allListings, userDeals] = await Promise.all([
        services.listings.listListings({ farmerId: user.id, includeInactive: true }),
        services.deals.listDealsForCurrentUser(),
      ]);
      setListings(allListings);
      setDeals(userDeals);

      const newBuyerOffers = userDeals.flatMap((deal) =>
        deal.offers
          .filter(
            (offer) =>
              offer.authorRole === 'buyer' && !seenOfferIds.current.has(offer.id)
          )
          .map((offer) => ({ deal, offer }))
      );
      if (initializedOffers.current && newBuyerOffers.length > 0) {
        const { deal, offer } = newBuyerOffers[newBuyerOffers.length - 1];
        const cropName = getCropLabel(
          deal.cropCode,
          deal.cropName,
          deal.cropNameHi,
          language
        );
        const openOffer = () => navigate(`/deal/${deal.id}`);
        const message =
          language === 'hi'
            ? 'एक खरीदार आपकी फसल खरीदना चाहता है।'
            : 'A buyer has made an offer for your produce.';

        if (transactionFeedback) {
          notify('info', `${cropName}: ${message}`, {
            label: language === 'hi' ? 'ऑफर देखें' : 'View offer',
            onAction: openOffer,
          });
        } else {
          showTransactionFeedback({
            status: 'success',
            title: language === 'hi' ? 'नया ऑफर मिला!' : 'New offer received',
            message,
            details: [
              { label: language === 'hi' ? 'फसल' : 'Produce', value: cropName },
              {
                label: language === 'hi' ? 'प्रस्तावित भाव' : 'Offered rate',
                value: formatRate(offer.ratePaisePerKg, language),
              },
              {
                label: language === 'hi' ? 'मात्रा' : 'Quantity',
                value: formatWeight(offer.weightG, language),
              },
            ],
            primaryLabel: language === 'hi' ? 'ऑफर देखें' : 'View offer',
            secondaryLabel: language === 'hi' ? 'बाद में' : 'Later',
            onPrimary: openOffer,
          });
        }
      }
      userDeals.forEach((deal) => {
        deal.offers.forEach((offer) => seenOfferIds.current.add(offer.id));
      });
      initializedOffers.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load listings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id, storeTick]);

  const filtered = listings.filter((l) =>
    tab === 'active' ? l.status === 'active' : l.status !== 'active'
  );

  const handleTogglePause = async (listing: Listing) => {
    const nextStatus = listing.status === 'active' ? 'paused' : 'active';
    try {
      await services.listings.updateListing(listing.id, { status: nextStatus }, listing.version);
      notify(
        'success',
        nextStatus === 'paused'
          ? language === 'hi'
            ? 'फसल रोकी गई।'
            : 'Listing paused.'
          : language === 'hi'
            ? 'फसल फिर से सक्रिय की गई।'
            : 'Listing resumed.'
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleMarkUnavailable = async (listing: Listing) => {
    try {
      await services.listings.updateListing(
        listing.id,
        { status: 'unavailable' },
        listing.version
      );
      notify('info', language === 'hi' ? 'फसल अनुपलब्ध चिह्नित की गई।' : 'Marked unavailable.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const openEdit = (listing: Listing) => {
    setEditing(listing);
    setEditWeight(String(listing.offeredWeightG / 1000));
    setEditRate(String(listing.ratePaisePerKg / 100));
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSavingEdit(true);
    try {
      await services.listings.updateListing(
        editing.id,
        { weightKg: Number(editWeight), rateRupeesPerKg: Number(editRate) },
        editing.version
      );
      setEditing(null);
      notify('success', language === 'hi' ? 'फसल अपडेट हो गई।' : 'Listing updated.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to update listing.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#18221B]">
              {language === 'hi' ? 'मेरी फसलें' : 'My Produce Listings'}
            </h1>
            <p className="text-sm text-[#66736A]">
              {language === 'hi'
                ? 'अपनी लिस्ट की गई फसलों का भाव और स्थिति प्रबंधित करें'
                : 'Manage rates, availability, and buyer offers for your produce'}
            </p>
          </div>
          <PrimaryButton variant="harvest" onClick={() => navigate('/farmer/sell')}>
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>{language === 'hi' ? 'नई फसल जोड़ें' : 'Add Produce'}</span>
          </PrimaryButton>
        </div>

        {/* Tabs */}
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
            {language === 'hi' ? 'सक्रिय फसलें' : 'Active'}
          </button>
          <button
            type="button"
            onClick={() => setTab('inactive')}
            className={`min-h-[42px] px-4 rounded-[8px] text-sm font-semibold cursor-pointer ${
              tab === 'inactive'
                ? 'bg-[#14532D] text-white'
                : 'bg-white border border-[#DFE7DD] text-[#18221B]'
            }`}
          >
            {language === 'hi' ? 'रोकी गई / बंद' : 'Paused / Unavailable'}
          </button>
        </div>

        {error && <ErrorState message={error} onRetry={loadData} language={language} />}

        {loading ? (
          <LoadingSkeleton rows={2} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={
              language === 'hi'
                ? 'इस श्रेणी में कोई फसल नहीं है।'
                : 'No listings in this tab.'
            }
            description={
              language === 'hi'
                ? 'खरीदारों से सीधे प्रस्ताव पाने के लिए अपनी फसल जोड़ें।'
                : 'Add your produce to start receiving offers from Patna buyers.'
            }
            actionLabel={language === 'hi' ? 'पहली फसल जोड़ें' : 'List Produce'}
            onAction={() => navigate('/farmer/sell')}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((listing) => {
              const linkedDeal = deals.find((d) => d.listingId === listing.id);
              return (
                <article
                  key={listing.id}
                  className="fg-card p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={listing.photoUrl || getCropImage(listing.cropCode)}
                      alt={getCropLabel(listing.cropCode, listing.cropName, listing.cropNameHi, language)}
                      loading="lazy"
                      decoding="async"
                      className="h-16 w-20 rounded-[8px] object-cover shrink-0 border border-[#DFE7DD]"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-[#18221B]">
                          {getCropLabel(listing.cropCode, listing.cropName, listing.cropNameHi, language)}
                        </h2>
                        <span className="rounded-[6px] bg-[#F8FAF7] border border-[#DFE7DD] px-2 py-0.5 text-xs font-semibold text-[#18221B] capitalize">
                          {language === 'hi'
                            ? {
                                active: 'सक्रिय',
                                paused: 'रोकी गई',
                                unavailable: 'अनुपलब्ध',
                                sold: 'बिक गई',
                              }[listing.status]
                            : {
                                active: 'Active',
                                paused: 'Paused',
                                unavailable: 'Unavailable',
                                sold: 'Sold',
                              }[listing.status]}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#14532D] tabular-nums">
                        {formatWeight(listing.remainingWeightG, language)} ·{' '}
                        {formatRate(listing.ratePaisePerKg, language)}
                      </p>
                      <p className="text-xs text-[#66736A]">
                        {language === 'hi' ? 'उपलब्ध:' : 'Available:'}{' '}
                        {formatRelativeDateLabel(listing.availableDate, businessDate, language)}
                      </p>
                      {linkedDeal && linkedDeal.offers.length > 0 && (
                        <p className="text-xs font-medium text-[#66736A]">
                          {language === 'hi'
                            ? `${linkedDeal.offers.length} प्रस्ताव`
                            : `${linkedDeal.offers.length} ${linkedDeal.offers.length === 1 ? 'offer' : 'offers'}`}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {linkedDeal && (
                      <PrimaryButton
                        type="button"
                        onClick={() => navigate(`/deal/${linkedDeal.id}`)}
                      >
                        <span>{language === 'hi' ? 'ऑफर देखें' : 'View Offer'}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </PrimaryButton>
                    )}
                    <SecondaryButton type="button" onClick={() => openEdit(listing)}>
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                      <span>{language === 'hi' ? 'बदलें' : 'Edit'}</span>
                    </SecondaryButton>
                    {listing.status !== 'sold' && listing.status !== 'unavailable' && (
                      <details className="relative">
                        <summary
                          aria-label={language === 'hi' ? 'अन्य फसल विकल्प' : 'More listing actions'}
                          className="inline-flex min-h-[48px] cursor-pointer list-none items-center gap-2 rounded-[8px] border border-[#DFE7DD] bg-white px-3.5 text-sm font-semibold text-[#18221B] hover:border-[#14532D] [&::-webkit-details-marker]:hidden"
                        >
                          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                          <span>{language === 'hi' ? 'अन्य' : 'More'}</span>
                        </summary>
                        <div className="absolute right-0 top-full z-10 mt-1 min-w-48 rounded-[10px] border border-[#DFE7DD] bg-white p-1 shadow-[0_8px_24px_rgba(24,34,27,0.12)]">
                          <button
                            type="button"
                            onClick={() => handleTogglePause(listing)}
                            className="inline-flex min-h-[44px] w-full items-center gap-2 rounded-[7px] px-3 text-left text-sm font-medium text-[#18221B] hover:bg-[#F8FAF7]"
                          >
                            {listing.status === 'active' ? (
                              <Pause className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Play className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span>
                              {listing.status === 'active'
                                ? language === 'hi' ? 'फसल रोकें' : 'Pause listing'
                                : language === 'hi' ? 'फसल फिर चालू करें' : 'Resume listing'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMarkUnavailable(listing)}
                            className="inline-flex min-h-[44px] w-full items-center rounded-[7px] px-3 text-left text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                          >
                            {language === 'hi' ? 'अनुपलब्ध करें' : 'Mark unavailable'}
                          </button>
                        </div>
                      </details>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <AccessibleDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={language === 'hi' ? 'फसल विवरण बदलें' : 'Edit Listing'}
      >
        <div className="space-y-4">
          <QuantityInput
            id="edit-listing-qty"
            label={language === 'hi' ? 'मात्रा (किलो)' : 'Quantity (kg)'}
            value={editWeight}
            onChange={setEditWeight}
            language={language}
            quickSteps={[]}
          />
          <PriceInput
            id="edit-listing-rate"
            label={language === 'hi' ? 'भाव (₹ प्रति किलो)' : 'Rate (₹/kg)'}
            value={editRate}
            onChange={setEditRate}
            language={language}
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setEditing(null)}>
              {language === 'hi' ? 'रद्द करें' : 'Cancel'}
            </SecondaryButton>
            <PrimaryButton type="button" onClick={saveEdit} loading={savingEdit}>
              {language === 'hi' ? 'सहेजें' : 'Save Changes'}
            </PrimaryButton>
          </div>
        </div>
      </AccessibleDialog>
    </AppShell>
  );
}
