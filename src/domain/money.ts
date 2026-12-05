import type { Language } from './types';

export const DEMO_SERVICE_FEE_BPS = 500; // 5.00%
export const DEMO_DELIVERY_FEE_PAISE = 120000; // ₹1,200
export const DEMO_BENCHMARK_RATE_PAISE_PER_KG = 3000; // ₹30/kg illustrative assumption

/**
 * Exact integer round-half-up division for non-negative integers.
 * Falls back cleanly for negative values.
 */
export function roundHalfUp(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    throw new Error('Invalid division arguments for roundHalfUp');
  }
  const bigNum = BigInt(Math.round(numerator));
  const bigDen = BigInt(Math.round(denominator));
  const sign = bigNum < 0n ? -1n : 1n;
  const absNum = bigNum < 0n ? -bigNum : bigNum;
  const quotient = (absNum * 2n + bigDen) / (2n * bigDen);
  return Number(sign * quotient);
}

/**
 * Parses a decimal rupee string or number (max 2 decimal places) into integer paise.
 */
export function parseRupeesToPaise(raw: string | number): number | null {
  const str = String(raw).trim();
  if (!str) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(str)) return null;
  const [whole, frac = ''] = str.split('.');
  const paise = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  if (!Number.isSafeInteger(paise) || paise < 0 || paise > 100_000_000_00) return null;
  return paise;
}

/**
 * Parses a decimal kilogram string or number (max 3 decimal places) into integer grams.
 */
export function parseKgToGrams(raw: string | number): number | null {
  const str = String(raw).trim();
  if (!str) return null;
  if (!/^\d+(\.\d{1,3})?$/.test(str)) return null;
  const [whole, frac = ''] = str.split('.');
  const grams = Number(whole) * 1000 + Number(frac.padEnd(3, '0'));
  if (!Number.isSafeInteger(grams) || grams < 0 || grams > 100_000_000) return null;
  return grams;
}

export function paiseToRupeesNumber(paise: number): number {
  return paise / 100;
}

export function gramsToKgNumber(grams: number): number {
  return grams / 1000;
}

export interface OrderTotalsInput {
  billableWeightG: number;
  ratePaisePerKg: number;
  serviceFeeBasisPoints: number;
  deliveryFeePaise: number;
}

export interface OrderTotals {
  produceValuePaise: number;
  serviceFeePaise: number;
  deliveryFeePaise: number;
  buyerTotalPaise: number;
}

export function computeOrderTotals(input: OrderTotalsInput): OrderTotals {
  const { billableWeightG, ratePaisePerKg, serviceFeeBasisPoints, deliveryFeePaise } = input;
  if (billableWeightG < 0 || ratePaisePerKg < 0 || serviceFeeBasisPoints < 0 || deliveryFeePaise < 0) {
    throw new Error('Negative inputs are not permitted in financial calculations');
  }
  const produceValuePaise = roundHalfUp(billableWeightG * ratePaisePerKg, 1000);
  const serviceFeePaise = roundHalfUp(produceValuePaise * serviceFeeBasisPoints, 10000);
  const buyerTotalPaise = produceValuePaise + serviceFeePaise + deliveryFeePaise;
  return {
    produceValuePaise,
    serviceFeePaise,
    deliveryFeePaise,
    buyerTotalPaise,
  };
}

export function computeFarmerEstimatedNetPaise(
  produceValuePaise: number,
  farmerTransportExpensePaise: number
): number {
  return produceValuePaise - farmerTransportExpensePaise;
}

export function computeEffectiveDeliveredRatePaisePerKg(
  buyerTotalPaise: number,
  billableWeightG: number
): number | null {
  if (billableWeightG <= 0) return null;
  return roundHalfUp(buyerTotalPaise * 1000, billableWeightG);
}

/**
 * Allocates integer paise freight proportionally by weight, distributing any remainder
 * deterministically across the first orders so the sum equals totalFreightPaise exactly.
 */
export function allocatePooledFreightPaise(
  items: Array<{ orderId: string; weightG: number }>,
  totalFreightPaise: number
): Array<{ orderId: string; weightG: number; freightPaise: number }> {
  const totalWeightG = items.reduce((acc, item) => acc + item.weightG, 0);
  if (totalWeightG <= 0 || items.length === 0) {
    return items.map((item) => ({ ...item, freightPaise: 0 }));
  }

  const baseAllocations = items.map((item) => {
    const exact = (item.weightG * totalFreightPaise) / totalWeightG;
    return {
      ...item,
      freightPaise: Math.floor(exact),
      remainder: exact - Math.floor(exact),
    };
  });

  const allocatedSum = baseAllocations.reduce((acc, a) => acc + a.freightPaise, 0);
  let remaining = totalFreightPaise - allocatedSum;

  const sortedIndices = baseAllocations
    .map((a, idx) => ({ idx, remainder: a.remainder }))
    .sort((a, b) => b.remainder - a.remainder || a.idx - b.idx);

  for (let i = 0; i < sortedIndices.length && remaining > 0; i++) {
    baseAllocations[sortedIndices[i].idx].freightPaise += 1;
    remaining -= 1;
  }

  return baseAllocations.map(({ orderId, weightG, freightPaise }) => ({
    orderId,
    weightG,
    freightPaise,
  }));
}

export function formatINR(paise: number, showDecimalsIfWhole = false): string {
  const isNegative = paise < 0;
  const absPaise = Math.abs(paise);
  const wholeRupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;

  const formattedWhole = wholeRupees.toLocaleString('en-IN');
  const sign = isNegative ? '-' : '';
  if (remPaise === 0 && !showDecimalsIfWhole) {
    return `${sign}₹${formattedWhole}`;
  }
  return `${sign}₹${formattedWhole}.${String(remPaise).padStart(2, '0')}`;
}

export function formatRate(paisePerKg: number, lang: Language): string {
  const unit = lang === 'hi' ? 'किलो' : 'kg';
  return `${formatINR(paisePerKg)} / ${unit}`;
}

export function formatWeight(grams: number, lang: Language): string {
  const unit = lang === 'hi' ? 'किलो' : 'kg';
  const kg = grams / 1000;
  const formatted = Number.isInteger(kg)
    ? kg.toLocaleString('en-IN')
    : kg.toLocaleString('en-IN', { maximumFractionDigits: 3 });
  return `${formatted} ${unit}`;
}
