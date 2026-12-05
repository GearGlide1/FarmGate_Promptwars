import type { Language } from '../domain/types';

export function t(lang: Language, hi: string, en: string): string {
  return lang === 'hi' ? hi : en;
}

export function formatRelativeDateLabel(dateStr: string, businessDate: string, lang: Language): string {
  if (!dateStr) return '';
  const [by, bm, bd] = businessDate.split('-').map(Number);
  const [dy, dm, dd] = dateStr.split('-').map(Number);
  const bMs = Date.UTC(by, bm - 1, bd);
  const dMs = Date.UTC(dy, dm - 1, dd);
  const diffDays = Math.round((dMs - bMs) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return lang === 'hi' ? 'आज' : 'Today';
  if (diffDays === 1) return lang === 'hi' ? 'कल' : 'Tomorrow';
  if (diffDays === 2) return lang === 'hi' ? 'परसों' : 'In 2 days';
  if (diffDays > 2 && diffDays <= 7) return lang === 'hi' ? `${diffDays} दिनों में` : `In ${diffDays} days`;
  return dateStr;
}
