import { useState } from 'react';
import { LogOut, MapPin, RotateCcw, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { AppShell } from '../../app/AppShell';
import { HubShell } from '../../app/HubShell';
import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { LanguageSelector } from '../../components/LanguageSelector';
import { services } from '../../services';

export function ProfilePage() {
  const { user, language, setLanguage, logout, resetDemo, notify } = useApp();
  const navigate = useNavigate();

  const [simulateError, setSimulateError] = useState(services.demo.getSimulateNextError());

  const handleToggleSimulateError = () => {
    const next = !simulateError;
    services.demo.setSimulateNextError(next);
    setSimulateError(next);
    notify(
      'info',
      next
        ? 'Armed: Next mutation request will simulate a recoverable network error.'
        : 'Disabled simulated error.'
    );
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const Shell = user?.role === 'hub' ? HubShell : AppShell;

  return (
    <Shell>
      <div className="mx-auto max-w-[600px] space-y-5">
        <h1 className="text-2xl font-bold text-[#18221B]">
          {language === 'hi' ? 'प्रोफ़ाइल और सहायता' : 'Profile & Help'}
        </h1>

        <section className="fg-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#18221B]">
                {language === 'hi' ? user?.nameHi : user?.name}
              </h2>
              <p className="text-sm text-[#66736A]">
                +91 {user?.phone} · <span className="uppercase font-semibold">{user?.role}</span>
              </p>
              <p className="text-xs text-[#66736A] flex items-center gap-1 mt-1">
                <MapPin className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
                <span>{language === 'hi' ? user?.localityHi : user?.locality}</span>
              </p>
            </div>
            <div className="h-12 w-12 rounded-full bg-[#EAF5E9] border border-[#14532D]/30 flex items-center justify-center font-bold text-[#14532D]">
              {user?.initials || 'FG'}
            </div>
          </div>

          <div className="border-t border-[#DFE7DD] pt-4 flex items-center justify-between">
            <span className="text-sm font-semibold text-[#18221B]">
              {language === 'hi' ? 'भाषा चुनें' : 'Preferred Language'}
            </span>
            <LanguageSelector language={language} onChange={setLanguage} />
          </div>
        </section>

        <section className="fg-card p-5 space-y-3 text-sm">
          <h2 className="text-base font-bold text-[#18221B]">
            {language === 'hi' ? 'FarmGate Hub सहायता' : 'Help & Hub Support'}
          </h2>
          <p className="text-[#18221B]">
            <strong>Hub:</strong> FarmGate Hub — Phulwari Sharif, Plot 14, Patna 801505
          </p>
          <p className="text-[#66736A]">
            {language === 'hi'
              ? 'किसान खेत से हब तक फसल खुद लाते हैं। हब पर तौल, गुणवत्ता जाँच और खरीदार तक डिलीवरी FarmGate करता है।'
              : 'Farmers arrange farm-to-hub transport. FarmGate manages weighing, quality inspection, and hub-to-buyer delivery.'}
          </p>
        </section>

        {/* Demo Utilities */}
        <section className="fg-card p-5 space-y-3">
          <h2 className="text-base font-bold text-[#18221B]">
            {language === 'hi' ? 'डेमो नियंत्रण' : 'Demo Controls'}
          </h2>
          <div className="flex flex-col sm:flex-row gap-3">
            <SecondaryButton type="button" onClick={handleToggleSimulateError} className="flex-1">
              <ShieldAlert className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
              <span>
                {simulateError ? 'Error Armed (1x)' : 'Simulate Next Request Error'}
              </span>
            </SecondaryButton>
            <SecondaryButton
              type="button"
              onClick={() => {
                resetDemo();
                navigate('/login');
              }}
              className="flex-1"
            >
              <RotateCcw className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
              <span>{language === 'hi' ? 'डेमो डेटा रीसेट करें' : 'Reset Demo Data'}</span>
            </SecondaryButton>
          </div>
        </section>

        <PrimaryButton type="button" fullWidth onClick={handleLogout}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{language === 'hi' ? 'लॉग आउट करें' : 'Logout'}</span>
        </PrimaryButton>
      </div>
    </Shell>
  );
}
