import React, { useState } from 'react';
import { ArrowRight, Check, HelpCircle, Play, Store, Tractor, ShoppingBasket } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { BRAND_ASSETS } from '../../assets/cropAssets';
import { AccessibleDialog } from '../../components/AccessibleDialog';
import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { LanguageSelector } from '../../components/LanguageSelector';
import { ErrorState } from '../../components/States';
import type { Role } from '../../domain/types';

export function LoginPage() {
  const { language, setLanguage, loginWithPhone, loginDemoRole } = useApp();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState<'farmer' | 'buyer'>('farmer');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const routeByRole = (role: Role) => {
    if (role === 'farmer') navigate('/farmer/dashboard');
    else if (role === 'buyer') navigate('/buyer/dashboard');
    else navigate('/hub/dashboard');
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await loginWithPhone(phone, selectedRole);
      routeByRole(user.role);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : language === 'hi'
            ? 'कृपया सही 10 अंकों का मोबाइल नंबर डालें।'
            : 'Please enter a valid 10-digit mobile number.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role: Role) => {
    setSubmitting(true);
    try {
      const user = await loginDemoRole(role);
      setDemoModalOpen(false);
      routeByRole(user.role);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8F2]">
      {/* Minimal White 72px Header */}
      <header className="bg-white border-b border-[#DFE7DD]">
        <div className="mx-auto max-w-[1280px] h-[72px] px-4 lg:px-6 flex items-center justify-between gap-3">
          <img
            src={BRAND_ASSETS.logo}
            alt="FarmGate"
            className="h-auto w-[112px] object-contain sm:w-[132px]"
          />
          <div className="flex items-center gap-2 sm:gap-4">
            <LanguageSelector language={language} onChange={setLanguage} compact />
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 text-sm font-semibold text-[#18221B] hover:text-[#14532D] cursor-pointer"
            >
              <HelpCircle className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
              <span className="hidden sm:inline">{language === 'hi' ? 'सहायता' : 'Help'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin('hub')}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-[8px] border border-[#DFE7DD] bg-[#F8FAF7] text-sm font-semibold text-[#14532D] hover:border-[#14532D] cursor-pointer"
            >
              <Store className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Hub Operator</span>
              <span className="sm:hidden">Hub</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main 2-Column Split */}
      <main className="flex-1 mx-auto w-full max-w-[1280px] px-4 lg:px-6 py-6 lg:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Left Story Column (55% -> 7 cols) */}
          <section className="lg:col-span-7 space-y-5 order-2 lg:order-1">
            <div className="space-y-3">
              <span className="inline-block rounded-full bg-[#EAF5E9] border border-[#14532D]/20 px-3 py-1 text-xs font-semibold text-[#14532D]">
                {language === 'hi'
                  ? 'पटना, बिहार · फुलवारी शरीफ संग्रहण हब'
                  : 'Patna, Bihar · Phulwari Sharif Collection Hub'}
              </span>
              <h1 className="text-[28px] sm:text-[36px] font-bold leading-[1.25] tracking-[-0.015em] text-[#18221B]">
                {language === 'hi' ? (
                  <>
                    अपनी फसल।
                    <br />
                    अपना{' '}
                    <span className="underline decoration-[#F5A900] decoration-4 underline-offset-4">
                      सही दाम।
                    </span>
                  </>
                ) : (
                  <>
                    Your Harvest.
                    <br />
                    Your{' '}
                    <span className="underline decoration-[#F5A900] decoration-4 underline-offset-4">
                      Fair Price.
                    </span>
                  </>
                )}
              </h1>
              <p className="text-base text-[#66736A] max-w-[56ch]">
                {language === 'hi'
                  ? 'सीधे थोक खरीदारों से जुड़ें, सही तौल व गुणवत्ता जाँच के साथ अपनी फसल बेचें।'
                  : 'Connect directly with bulk buyers in Patna. Transparent pricing, verified hub weighing, and managed hub-to-buyer delivery.'}
              </p>
            </div>

            {/* Framed Farmer Portrait */}
            <div className="overflow-hidden rounded-[16px] border border-[#DFE7DD] bg-white">
              <div className="aspect-[16/10] w-full overflow-hidden">
                <img
                  src={BRAND_ASSETS.farmerHero}
                  alt={
                    language === 'hi'
                      ? 'खेत में चुकंदर की फसल संभालती महिला किसान'
                      : 'Woman farmer tending a beet crop in a field'
                  }
                  className="h-full w-full object-cover object-center"
                />
              </div>

              {/* Clean Solid 3-Step Flow Explainer */}
              <div className="border-t border-[#DFE7DD] bg-[#F8FAF7] px-4 py-3.5 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 sm:gap-3 text-sm font-semibold text-[#18221B]">
                    <span className="inline-flex items-center gap-1.5">
                      <Tractor className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
                      <span>{language === 'hi' ? 'किसान' : 'Farmer'}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#66736A]" aria-hidden="true" />
                    <span className="inline-flex items-center gap-1.5 text-[#14532D]">
                      <Store className="h-4 w-4" aria-hidden="true" />
                      <span>FarmGate Hub</span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#66736A]" aria-hidden="true" />
                    <span className="inline-flex items-center gap-1.5">
                      <ShoppingBasket className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
                      <span>{language === 'hi' ? 'खरीदार' : 'Buyer'}</span>
                    </span>
                  </div>
                  <span className="rounded-full bg-[#FEF3C7] border border-[#F5A900]/40 px-3 py-1 text-xs font-bold text-[#18221B]">
                    {language === 'hi'
                      ? 'फसल आपकी, हब से डिलीवरी हमारी।'
                      : 'Farm-to-Hub yours, Hub-to-Buyer ours.'}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Right Onboarding Card (45% -> 5 cols) */}
          <section className="lg:col-span-5 order-1 lg:order-2">
            <div className="rounded-[16px] border border-[#DFE7DD] bg-white p-5 sm:p-7">
              <div className="mb-5">
                <h2 className="text-2xl font-bold text-[#18221B]">
                  {language === 'hi' ? 'FarmGate में आपका स्वागत है' : 'Welcome to FarmGate'}
                </h2>
                <p className="mt-1 text-sm text-[#66736A]">
                  {language === 'hi'
                    ? 'आगे बढ़ने के लिए अपनी भूमिका चुनें।'
                    : 'Choose your role to continue.'}
                </p>
              </div>

              <form onSubmit={handlePhoneSubmit} className="space-y-4">
                {/* Role Toggle Tiles */}
                <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Select role">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedRole === 'farmer'}
                    onClick={() => setSelectedRole('farmer')}
                    className={`relative flex flex-col items-start justify-between min-h-[104px] rounded-[12px] p-3.5 text-left transition-colors cursor-pointer ${
                      selectedRole === 'farmer'
                        ? 'bg-[#EAF5E9] border-2 border-[#14532D]'
                        : 'bg-white border border-[#DFE7DD] hover:border-[#14532D]/50'
                    }`}
                  >
                    {selectedRole === 'farmer' && (
                      <span className="absolute top-2.5 right-2.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#15803D] text-white">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                    <Tractor className="h-6 w-6 text-[#14532D]" aria-hidden="true" />
                    <div className="mt-2">
                      <div className="text-base font-bold text-[#18221B]">
                        {language === 'hi' ? 'मैं किसान हूँ' : "I'm a Farmer"}
                      </div>
                      <div className="text-xs text-[#66736A]">
                        {language === 'hi' ? 'अपनी फसल बेचें' : 'Sell produce directly'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedRole === 'buyer'}
                    onClick={() => setSelectedRole('buyer')}
                    className={`relative flex flex-col items-start justify-between min-h-[104px] rounded-[12px] p-3.5 text-left transition-colors cursor-pointer ${
                      selectedRole === 'buyer'
                        ? 'bg-[#EAF5E9] border-2 border-[#14532D]'
                        : 'bg-white border border-[#DFE7DD] hover:border-[#14532D]/50'
                    }`}
                  >
                    {selectedRole === 'buyer' && (
                      <span className="absolute top-2.5 right-2.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#15803D] text-white">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                    <ShoppingBasket className="h-6 w-6 text-[#14532D]" aria-hidden="true" />
                    <div className="mt-2">
                      <div className="text-base font-bold text-[#18221B]">
                        {language === 'hi' ? 'मैं खरीदार हूँ' : "I'm a Buyer"}
                      </div>
                      <div className="text-xs text-[#66736A]">
                        {language === 'hi' ? 'थोक में सब्जियाँ खरीदें' : 'Buy bulk produce'}
                      </div>
                    </div>
                  </button>
                </div>

                {/* Mobile Number Input */}
                <div>
                  <label
                    htmlFor="login-phone"
                    className="block text-sm font-semibold text-[#18221B] mb-1.5"
                  >
                    {language === 'hi' ? 'मोबाइल नंबर (सिम्युलेटेड डेमो)' : 'Mobile Number (Simulated Demo)'}
                  </label>
                  <div className="flex items-center rounded-[8px] border border-[#DFE7DD] bg-white min-h-[48px] overflow-hidden focus-within:border-[#14532D]">
                    <span className="px-3.5 py-2.5 text-sm font-semibold text-[#18221B] bg-[#F8FAF7] border-r border-[#DFE7DD]">
                      +91
                    </span>
                    <input
                      id="login-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                      placeholder={language === 'hi' ? '10 अंकों का नंबर डालें' : 'Enter 10-digit number'}
                      className="w-full min-h-[48px] px-3.5 py-2 text-base text-[#18221B] bg-transparent focus:outline-none tabular-nums"
                    />
                  </div>
                </div>

                {error && <ErrorState message={error} language={language} />}

                <PrimaryButton type="submit" fullWidth loading={submitting}>
                  <span>{language === 'hi' ? 'आगे बढ़ें' : 'Continue'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </PrimaryButton>
              </form>

              <div className="my-4 flex items-center gap-3 text-xs text-[#66736A]">
                <div className="h-px flex-1 bg-[#DFE7DD]" />
                <span>{language === 'hi' ? 'या' : 'or'}</span>
                <div className="h-px flex-1 bg-[#DFE7DD]" />
              </div>

              <SecondaryButton
                type="button"
                fullWidth
                onClick={() => setDemoModalOpen(true)}
              >
                <Play className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
                <span>
                  {language === 'hi' ? 'डेमो अकाउंट से शुरू करें' : 'Start with Demo Account'}
                </span>
              </SecondaryButton>

              <p className="mt-4 text-xs text-center text-[#66736A]">
                {language === 'hi'
                  ? 'यह Phase 1 डेमो है — कोई वास्तविक OTP, भुगतान या सर्वर कॉल नहीं होती।'
                  : 'Phase 1 Frontend Demo — no real OTP, live payment, or backend calls.'}
              </p>
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#DFE7DD] bg-white">
        <div className="mx-auto max-w-[1280px] px-4 lg:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#66736A]">
          <span>© 2026 FarmGate · Patna, Bihar</span>
          <span>
            {language === 'hi'
              ? 'Phulwari Sharif Hub · केवल डेमो उपयोग के लिए'
              : 'Phulwari Sharif Hub · Demonstration Build'}
          </span>
        </div>
      </footer>

      {/* 1-Click Demo Role Picker Dialog */}
      <AccessibleDialog
        open={demoModalOpen}
        onClose={() => setDemoModalOpen(false)}
        title={language === 'hi' ? 'डेमो अकाउंट चुनें' : 'Choose a Demo Account'}
      >
        <div className="space-y-3">
          <p className="text-sm text-[#66736A]">
            {language === 'hi'
              ? 'तीनों भूमिकाओं में एक ही साझा डेटा रहता है। किसी भी भूमिका से शुरू करें:'
              : 'All three roles share one synchronized local demo store. Select an actor:'}
          </p>
          <button
            type="button"
            onClick={() => handleDemoLogin('farmer')}
            className="w-full flex items-center justify-between rounded-[12px] border border-[#DFE7DD] bg-[#EAF5E9] p-4 text-left hover:border-[#14532D] cursor-pointer"
          >
            <div>
              <div className="font-bold text-[#14532D]">Rajesh Kumar (Farmer · किसान)</div>
              <div className="text-xs text-[#18221B] mt-0.5">
                Phulwari Sharif, Patna · Lists 500 kg Onion @ ₹23/kg
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => handleDemoLogin('buyer')}
            className="w-full flex items-center justify-between rounded-[12px] border border-[#DFE7DD] bg-white p-4 text-left hover:border-[#14532D] cursor-pointer"
          >
            <div>
              <div className="font-bold text-[#18221B]">Green Valley Society (Buyer · खरीदार)</div>
              <div className="text-xs text-[#66736A] mt-0.5">
                Boring Road, Patna · Requests 500 kg Onion @ ₹22/kg
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => handleDemoLogin('hub')}
            className="w-full flex items-center justify-between rounded-[12px] border border-[#DFE7DD] bg-white p-4 text-left hover:border-[#14532D] cursor-pointer"
          >
            <div>
              <div className="font-bold text-[#18221B]">Amit Verma (Hub Operator · हब)</div>
              <div className="text-xs text-[#66736A] mt-0.5">
                FarmGate Hub Phulwari Sharif · Receive, inspect & dispatch
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
          </button>
        </div>
      </AccessibleDialog>

      {/* Help Dialog */}
      <AccessibleDialog
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title={language === 'hi' ? 'FarmGate सहायता' : 'FarmGate Help'}
      >
        <div className="space-y-3 text-sm text-[#18221B]">
          <p>
            <strong>{language === 'hi' ? 'जिम्मेदारी विभाजन:' : 'Responsibility Split:'}</strong>{' '}
            {language === 'hi'
              ? 'किसान अपनी फसल खुद FarmGate Hub (फुलवारी शरीफ, पटना) तक लाते हैं। हब पर तौल, गुणवत्ता जाँच और खरीदार तक डिलीवरी FarmGate करता है।'
              : 'Farmers arrange and pay for farm-to-hub transport. FarmGate handles weighing, quality inspection, and hub-to-buyer delivery.'}
          </p>
          <p>
            <strong>{language === 'hi' ? 'हब पता:' : 'Hub Address:'}</strong> Plot 14, Near Phulwari Sharif Block Office, Patna (6:00 AM – 8:00 PM)
          </p>
        </div>
      </AccessibleDialog>
    </div>
  );
}
