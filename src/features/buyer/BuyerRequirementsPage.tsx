import { useEffect, useState } from 'react';
import { ArrowRight, Edit3, Plus, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { AppShell } from '../../app/AppShell';
import { getCropImage, getCropLabel } from '../../assets/cropAssets';
import { AccessibleDialog } from '../../components/AccessibleDialog';
import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { PriceInput, QuantityInput } from '../../components/FormFields';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/States';
import { formatRate, formatWeight } from '../../domain/money';
import type { Deal, Requirement } from '../../domain/types';
import { formatRelativeDateLabel } from '../../locales/copy';
import { services } from '../../services';

export function BuyerRequirementsPage() {
  const { user, language, businessDate, storeTick, notify } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'open' | 'closed'>('open');
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState<Requirement | null>(null);
  const [editWeight, setEditWeight] = useState('');
  const [editRate, setEditRate] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [reqs, userDeals] = await Promise.all([
        services.requirements.listRequirements({ buyerId: user.id, includeClosed: true }),
        services.deals.listDealsForCurrentUser(),
      ]);
      setRequirements(reqs);
      setDeals(userDeals);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load requirements.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id, storeTick]);

  const filtered = requirements.filter((r) =>
    tab === 'open' ? r.status === 'open' || r.status === 'negotiating' : r.status === 'closed' || r.status === 'fulfilled'
  );

  const handleCloseReq = async (req: Requirement) => {
    try {
      await services.requirements.updateRequirement(req.id, { status: 'closed' }, req.version);
      notify('info', language === 'hi' ? 'मांग बंद की गई।' : 'Requirement closed.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await services.requirements.updateRequirement(
        editing.id,
        { weightKg: Number(editWeight), targetRateRupeesPerKg: Number(editRate) },
        editing.version
      );
      setEditing(null);
      notify('success', language === 'hi' ? 'मांग अपडेट हो गई।' : 'Requirement updated.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not update requirement.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#18221B]">
              {language === 'hi' ? 'मेरी थोक मांग' : 'My Requirements'}
            </h1>
            <p className="text-sm text-[#66736A]">
              {language === 'hi'
                ? 'पोस्ट की गई मांग और किसानों के प्रस्ताव देखें'
                : 'Manage posted bulk requirements and review farmer offers'}
            </p>
          </div>
          <PrimaryButton onClick={() => navigate('/buyer/requirements/new')}>
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>{language === 'hi' ? 'नई मांग पोस्ट करें' : 'Post Requirement'}</span>
          </PrimaryButton>
        </div>

        <div className="flex gap-2 border-b border-[#DFE7DD] pb-2">
          <button
            type="button"
            onClick={() => setTab('open')}
            className={`min-h-[42px] px-4 rounded-[8px] text-sm font-semibold cursor-pointer ${
              tab === 'open'
                ? 'bg-[#14532D] text-white'
                : 'bg-white border border-[#DFE7DD] text-[#18221B]'
            }`}
          >
            {language === 'hi' ? 'सक्रिय' : 'Open / Negotiating'}
          </button>
          <button
            type="button"
            onClick={() => setTab('closed')}
            className={`min-h-[42px] px-4 rounded-[8px] text-sm font-semibold cursor-pointer ${
              tab === 'closed'
                ? 'bg-[#14532D] text-white'
                : 'bg-white border border-[#DFE7DD] text-[#18221B]'
            }`}
          >
            {language === 'hi' ? 'बंद / पूर्ण' : 'Closed / Fulfilled'}
          </button>
        </div>

        {error && <ErrorState message={error} onRetry={loadData} language={language} />}

        {loading ? (
          <LoadingSkeleton rows={2} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={language === 'hi' ? 'कोई मांग नहीं है' : 'No requirements in this tab'}
            description={
              language === 'hi'
                ? 'सीधे किसानों से प्रस्ताव पाने के लिए नई मांग जोड़ें।'
                : 'Post a bulk requirement to receive offers from Patna farmers.'
            }
            actionLabel={language === 'hi' ? 'मांग पोस्ट करें' : 'Post Requirement'}
            onAction={() => navigate('/buyer/requirements/new')}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((req) => {
              const linkedDeal = deals.find((d) => d.requirementId === req.id);
              return (
                <article
                  key={req.id}
                  className="fg-card p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={getCropImage(req.cropCode)}
                      alt={getCropLabel(req.cropCode, req.cropName, req.cropNameHi, language)}
                      className="h-16 w-20 rounded-[8px] object-cover shrink-0 border border-[#DFE7DD]"
                    />
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-[#18221B]">
                          {getCropLabel(req.cropCode, req.cropName, req.cropNameHi, language)}
                        </h2>
                        <span className="rounded-[6px] bg-[#F8FAF7] border border-[#DFE7DD] px-2 py-0.5 text-xs font-semibold capitalize">
                          {req.status}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#14532D] tabular-nums">
                        {formatWeight(req.remainingWeightG, language)} · Target{' '}
                        {formatRate(req.targetRatePaisePerKg, language)}
                      </p>
                      <p className="text-xs text-[#66736A]">
                        Needed: {formatRelativeDateLabel(req.deliveryDate, businessDate, language)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {linkedDeal && (
                      <PrimaryButton
                        type="button"
                        onClick={() => navigate(`/deal/${linkedDeal.id}`)}
                      >
                        <span>{language === 'hi' ? 'प्रस्ताव देखें' : 'View Offers'}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </PrimaryButton>
                    )}
                    {req.status !== 'closed' && req.status !== 'fulfilled' && (
                      <>
                        <SecondaryButton
                          type="button"
                          onClick={() => {
                            setEditing(req);
                            setEditWeight(String(req.requiredWeightG / 1000));
                            setEditRate(String(req.targetRatePaisePerKg / 100));
                          }}
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                          <span>{language === 'hi' ? 'बदलें' : 'Edit'}</span>
                        </SecondaryButton>
                        <button
                          type="button"
                          onClick={() => handleCloseReq(req)}
                          className="inline-flex items-center gap-1 min-h-[48px] px-3 text-sm font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>{language === 'hi' ? 'बंद करें' : 'Close'}</span>
                        </button>
                      </>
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
        title={language === 'hi' ? 'मांग बदलें' : 'Edit Requirement'}
      >
        <div className="space-y-4">
          <QuantityInput
            id="edit-req-qty"
            label={language === 'hi' ? 'मात्रा (किलो)' : 'Quantity (kg)'}
            value={editWeight}
            onChange={setEditWeight}
            language={language}
            quickSteps={[]}
          />
          <PriceInput
            id="edit-req-rate"
            label={language === 'hi' ? 'लक्ष्य भाव (₹/किलो)' : 'Target Rate (₹/kg)'}
            value={editRate}
            onChange={setEditRate}
            language={language}
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setEditing(null)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="button" onClick={handleSaveEdit} loading={saving}>
              Save
            </PrimaryButton>
          </div>
        </div>
      </AccessibleDialog>
    </AppShell>
  );
}
