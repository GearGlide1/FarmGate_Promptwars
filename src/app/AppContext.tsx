import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Language, Role, User } from '../domain/types';
import type { TransactionFeedback } from '../components/TransactionFeedbackDialog';
import { isLiveMode, services } from '../services';
import { mockStore } from '../services/mock/mockStore';
import { getLiveStateSnapshot, subscribeLiveStore } from '../services/live/liveServices';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
  action?: {
    label: string;
    onAction: () => void;
  };
}

interface AppContextValue {
  user: User | null;
  language: Language;
  businessDate: string;
  storeTick: number;
  toasts: ToastMessage[];
  transactionFeedback: TransactionFeedback | null;
  setLanguage: (lang: Language) => void;
  loginDemoRole: (role: Role) => Promise<User>;
  loginWithPhone: (phone: string, role: 'farmer' | 'buyer') => Promise<User>;
  logout: () => Promise<void>;
  resetDemo: () => void;
  notify: (
    type: ToastMessage['type'],
    text: string,
    action?: ToastMessage['action']
  ) => void;
  dismissToast: (id: string) => void;
  showTransactionFeedback: (feedback: TransactionFeedback) => void;
  dismissTransactionFeedback: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [storeTick, setStoreTick] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [transactionFeedback, setTransactionFeedback] = useState<TransactionFeedback | null>(null);

  useEffect(() => {
    if (!isLiveMode) {
      return mockStore.subscribe(() => {
        setStoreTick((n) => n + 1);
      });
    }
    const unsub = subscribeLiveStore(() => {
      setStoreTick((n) => n + 1);
    });
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setStoreTick((n) => n + 1);
      }
    }, 15_000);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, []);

  const mockState = mockStore.getState();
  const liveState = isLiveMode ? getLiveStateSnapshot() : null;
  const user = isLiveMode
    ? liveState!.user
    : mockState.currentUserId
      ? mockState.users[mockState.currentUserId] || null
      : null;
  const language = isLiveMode ? liveState!.language : mockState.language;
  const businessDate = isLiveMode ? liveState!.businessDate : mockState.businessDate;

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showTransactionFeedback = useCallback((feedback: TransactionFeedback) => {
    setTransactionFeedback(feedback);
  }, []);

  const dismissTransactionFeedback = useCallback(() => {
    setTransactionFeedback(null);
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], text: string, action?: ToastMessage['action']) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, text, action }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const setLanguage = useCallback((lang: Language) => {
    services.demo.setLanguage(lang);
  }, []);

  const loginDemoRole = useCallback(async (role: Role) => {
    return services.auth.loginDemoRole(role);
  }, []);

  const loginWithPhone = useCallback(async (phone: string, role: 'farmer' | 'buyer') => {
    return services.auth.loginWithPhone(phone, role);
  }, []);

  const logout = useCallback(async () => {
    await services.auth.logout();
  }, []);

  const resetDemo = useCallback(() => {
    services.demo.resetDemo();
    notify('info', language === 'hi' ? 'डेमो डेटा रीसेट किया गया।' : 'Demo data reset to initial state.');
  }, [language, notify]);

  return (
    <AppContext.Provider
      value={{
        user,
        language,
        businessDate,
        storeTick,
        toasts,
        transactionFeedback,
        setLanguage,
        loginDemoRole,
        loginWithPhone,
        logout,
        resetDemo,
        notify,
        dismissToast,
        showTransactionFeedback,
        dismissTransactionFeedback,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
