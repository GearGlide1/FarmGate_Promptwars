import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import type { Role } from '../domain/types';
import { PrimaryButton } from '../components/Buttons';
import { useApp } from './AppContext';
import { AppShell } from './AppShell';
import { HubShell } from './HubShell';

export function RequireRole({
  allowed,
  children,
}: {
  allowed: Role[];
  children: React.ReactNode;
}) {
  const { user, language } = useApp();
  const navigate = useNavigate();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowed.includes(user.role)) {
    const Shell = user.role === 'hub' ? HubShell : AppShell;
    const homeRoute =
      user.role === 'farmer'
        ? '/farmer/dashboard'
        : user.role === 'buyer'
          ? '/buyer/dashboard'
          : '/hub/dashboard';

    return (
      <Shell>
        <div className="mx-auto max-w-md fg-card p-6 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF2F2] text-[#B91C1C]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-[#18221B]">
            {language === 'hi' ? 'इस पृष्ठ की अनुमति नहीं है' : 'Access Denied for Current Role'}
          </h1>
          <p className="text-sm text-[#66736A]">
            {language === 'hi'
              ? `आप अभी ${user.role} के रूप में लॉग इन हैं। इस पृष्ठ पर जाने के लिए सही डेमो रोल चुनें।`
              : `You are signed in as "${user.role}". Switch demo role or return to your dashboard.`}
          </p>
          <PrimaryButton type="button" onClick={() => navigate(homeRoute)}>
            {language === 'hi' ? 'अपने डैशबोर्ड पर जाएं' : 'Go to My Dashboard'}
          </PrimaryButton>
        </div>
      </Shell>
    );
  }

  return <>{children}</>;
}
