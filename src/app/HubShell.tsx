import React from 'react';
import { ClipboardCheck, HelpCircle, LogOut, Package, Truck } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BRAND_ASSETS } from '../assets/cropAssets';
import { LanguageSelector } from '../components/LanguageSelector';
import { ToastContainer } from '../components/States';
import { TransactionFeedbackDialog } from '../components/TransactionFeedbackDialog';
import { useApp } from './AppContext';
import { DemoRoleSwitcher } from './DemoRoleBar';

export function HubShell({ children }: { children: React.ReactNode }) {
  const {
    language,
    setLanguage,
    logout,
    toasts,
    dismissToast,
    transactionFeedback,
    dismissTransactionFeedback,
  } = useApp();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const tabs = [
    {
      to: '/hub/dashboard',
      label: language === 'hi' ? 'आवक और जाँच' : 'Receiving & Inspection',
      icon: ClipboardCheck,
    },
    {
      to: '/hub/dispatch',
      label: language === 'hi' ? 'डिस्पैच और वाहन' : 'Dispatch & Logistics',
      icon: Truck,
    },
    {
      to: '/orders',
      label: language === 'hi' ? 'सभी ऑर्डर' : 'All Order Records',
      icon: Package,
    },
    {
      to: '/profile',
      label: language === 'hi' ? 'प्रोफ़ाइल / मदद' : 'Profile & Help',
      icon: HelpCircle,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8F2]">
      <div className="bg-[#EAF5E9] border-b border-[#DFE7DD] px-4 py-1.5">
        <div className="mx-auto max-w-[1280px] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#14532D]">
            {language === 'hi'
              ? 'Hub Operator डेमो मोड · Phulwari Sharif'
              : 'Hub Operator Demo Mode · Phulwari Sharif'}
          </span>
          <DemoRoleSwitcher />
        </div>
      </div>

      <header className="sticky top-0 z-30 bg-white border-b border-[#DFE7DD]">
        <div className="mx-auto max-w-[1280px] h-16 px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/hub/dashboard" className="shrink-0">
              <img
                src={BRAND_ASSETS.logo}
                alt="FarmGate"
                className="h-auto w-[112px] object-contain sm:w-[132px]"
              />
            </Link>
            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <span className="text-sm font-bold text-[#18221B] truncate">
                FarmGate Hub · Phulwari Sharif
              </span>
              <span className="rounded-[6px] bg-[#EAF5E9] border border-[#14532D]/20 px-2 py-0.5 text-xs font-semibold text-[#14532D]">
                {language === 'hi' ? 'हब ऑपरेटर' : 'Hub Operator'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSelector language={language} onChange={setLanguage} compact />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-[8px] border border-[#DFE7DD] text-sm font-semibold text-[#18221B] hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{language === 'hi' ? 'लॉग आउट' : 'Logout'}</span>
            </button>
          </div>
        </div>

        {/* Hub Sub-tabs */}
        <div className="border-t border-[#DFE7DD] bg-[#F8FAF7]">
          <div className="mx-auto max-w-[1280px] px-4 lg:px-6 flex overflow-x-auto gap-2 py-2">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-[8px] text-sm font-semibold whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-[#14532D] text-white'
                        : 'bg-white border border-[#DFE7DD] text-[#18221B] hover:border-[#14532D]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1280px] px-4 lg:px-6 py-6">
        {children}
      </main>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <TransactionFeedbackDialog
        feedback={transactionFeedback}
        language={language}
        onClose={dismissTransactionFeedback}
      />
    </div>
  );
}
