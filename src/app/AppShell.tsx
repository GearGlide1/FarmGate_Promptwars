import React from 'react';
import { Home, ListChecks, MapPin, Package, Store } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { BRAND_ASSETS } from '../assets/cropAssets';
import { LanguageSelector } from '../components/LanguageSelector';
import { ToastContainer } from '../components/States';
import { TransactionFeedbackDialog } from '../components/TransactionFeedbackDialog';
import { useApp } from './AppContext';
import { DemoRoleSwitcher } from './DemoRoleBar';

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    language,
    setLanguage,
    toasts,
    dismissToast,
    transactionFeedback,
    dismissTransactionFeedback,
  } = useApp();
  const location = useLocation();

  const isFarmer = user?.role === 'farmer';

  const navItems = isFarmer
    ? [
        {
          to: '/farmer/dashboard',
          label: language === 'hi' ? 'होम' : 'Home',
          icon: Home,
        },
        {
          to: '/marketplace',
          label: language === 'hi' ? 'बाज़ार' : 'Marketplace',
          icon: Store,
        },
        {
          to: '/farmer/listings',
          label: language === 'hi' ? 'मेरी फसलें' : 'My Produce',
          icon: ListChecks,
        },
        {
          to: '/orders',
          label: language === 'hi' ? 'मेरे ऑर्डर' : 'Orders',
          icon: Package,
        },
      ]
    : [
        {
          to: '/buyer/dashboard',
          label: language === 'hi' ? 'होम' : 'Home',
          icon: Home,
        },
        {
          to: '/marketplace',
          label: language === 'hi' ? 'बाज़ार' : 'Marketplace',
          icon: Store,
        },
        {
          to: '/buyer/requirements',
          label: language === 'hi' ? 'मेरी मांग' : 'My Requirements',
          icon: ListChecks,
        },
        {
          to: '/orders',
          label: language === 'hi' ? 'मेरे ऑर्डर' : 'Orders',
          icon: Package,
        },
      ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8F2]">
      {/* Top Demo Banner for Role Switching */}
      <div className="bg-[#EAF5E9] border-b border-[#DFE7DD] px-4 py-1.5">
        <div className="mx-auto max-w-[1280px] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#14532D]">
            {language === 'hi'
              ? 'डेमो मोड: सभी डेटा स्थानीय और सिम्युलेटेड है।'
              : 'Demo Mode: All records and settlements are simulated locally.'}
          </span>
          <DemoRoleSwitcher />
        </div>
      </div>

      {/* Primary Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#DFE7DD]">
        <div className="mx-auto max-w-[1280px] h-16 lg:h-[72px] px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to={isFarmer ? '/farmer/dashboard' : '/buyer/dashboard'}
              className="flex items-center gap-2 shrink-0"
            >
              <img
                src={BRAND_ASSETS.logo}
                alt="FarmGate"
                className="h-auto w-[112px] object-contain sm:w-[132px]"
              />
            </Link>
            <div className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#DFE7DD] bg-[#F8FAF7] px-3 py-1 text-xs font-semibold text-[#18221B]">
              <MapPin className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
              <span>{language === 'hi' ? 'पटना, बिहार' : 'Patna, Bihar'}</span>
            </div>
          </div>

          {/* Desktop Center Navigation */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-6 h-full">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 h-full border-b-2 px-1 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'border-[#14532D] text-[#14532D]'
                        : 'border-transparent text-[#66736A] hover:text-[#18221B]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSelector language={language} onChange={setLanguage} compact />
            <Link
              to="/profile"
              aria-label="Profile and help"
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full border text-sm font-bold transition-colors ${
                location.pathname === '/profile'
                  ? 'bg-[#14532D] border-[#14532D] text-white'
                  : 'bg-[#EAF5E9] border-[#DFE7DD] text-[#14532D] hover:border-[#14532D]'
              }`}
            >
              {user?.initials || 'FG'}
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-[1280px] px-4 lg:px-6 py-5 lg:py-7 pb-24 md:pb-10">
        {children}
      </main>

      {/* Desktop Footer */}
      <footer className="hidden md:block border-t border-[#DFE7DD] bg-white">
        <div className="mx-auto max-w-[1280px] px-6 py-4 flex items-center justify-between text-xs text-[#66736A]">
          <span>
            FarmGate — {language === 'hi' ? 'अपनी फसल, अपना सही दाम।' : 'Direct Farmer-to-Buyer Bulk Marketplace, Patna'}
          </span>
          <div className="flex items-center gap-4">
            <Link to="/profile" className="hover:text-[#14532D] font-medium">
              {language === 'hi' ? 'सहायता और प्रोफ़ाइल' : 'Help & Profile'}
            </Link>
            <span>© 2026 FarmGate Demo</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-[#DFE7DD] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] font-semibold transition-colors ${
                    isActive
                      ? 'text-[#14532D] border-t-2 border-[#14532D] bg-[#EAF5E9]/40'
                      : 'text-[#66736A] border-t-2 border-transparent'
                  }`
                }
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="truncate max-w-[80px]">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <TransactionFeedbackDialog
        feedback={transactionFeedback}
        language={language}
        onClose={dismissTransactionFeedback}
      />
    </div>
  );
}
