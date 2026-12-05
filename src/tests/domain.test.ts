import { describe, expect, it } from 'vitest';
import {
  allocatePooledFreightPaise,
  computeEffectiveDeliveredRatePaisePerKg,
  computeFarmerEstimatedNetPaise,
  computeOrderTotals,
  formatINR,
  parseKgToGrams,
  parseRupeesToPaise,
  roundHalfUp,
} from '../domain/money';
import { validateDispatchBatch, validateInspectionWeights } from '../domain/orderLifecycle';
import type { Order } from '../domain/types';

describe('Domain money & weight arithmetic', () => {
  it('computes exact canonical totals for 500 kg @ ₹23/kg', () => {
    const totals = computeOrderTotals({
      billableWeightG: 500_000,
      ratePaisePerKg: 2300,
      serviceFeeBasisPoints: 500,
      deliveryFeePaise: 120_000,
    });
    expect(totals.produceValuePaise).toBe(1_150_000); // ₹11,500
    expect(totals.serviceFeePaise).toBe(57_500); // ₹575
    expect(totals.deliveryFeePaise).toBe(120_000); // ₹1,200
    expect(totals.buyerTotalPaise).toBe(1_327_500); // ₹13,275

    const effective = computeEffectiveDeliveredRatePaisePerKg(totals.buyerTotalPaise, 500_000);
    expect(effective).toBe(2655); // ₹26.55/kg
    expect(formatINR(effective!, true)).toBe('₹26.55');

    const net = computeFarmerEstimatedNetPaise(totals.produceValuePaise, 80_000);
    expect(net).toBe(1_070_000); // ₹10,700
    expect(formatINR(net)).toBe('₹10,700');
  });

  it('uses round-half-up consistently', () => {
    expect(roundHalfUp(5, 2)).toBe(3);
    expect(roundHalfUp(4, 2)).toBe(2);
    expect(roundHalfUp(1, 2)).toBe(1);
  });

  it('rejects invalid decimal precision and negative inputs', () => {
    expect(parseRupeesToPaise('23.45')).toBe(2345);
    expect(parseRupeesToPaise('23.456')).toBeNull();
    expect(parseRupeesToPaise('-10')).toBeNull();
    expect(parseKgToGrams('500.001')).toBe(500_001);
    expect(parseKgToGrams('500.0001')).toBeNull();
  });

  it('validates inspection weights and rejects rejected > received', () => {
    expect(validateInspectionWeights(510_000, 10_000)).toEqual({
      valid: true,
      acceptedWeightG: 500_000,
    });
    const invalid = validateInspectionWeights(500_000, 510_000);
    expect(invalid.valid).toBe(false);
    expect(validateInspectionWeights(0, 0).valid).toBe(false);
  });

  it('enforces exact vehicle capacity boundary (500 kg passes, 500.001 kg fails)', () => {
    const baseOrder = {
      id: 'FG-TEST',
      stage: 'READY_FOR_DISPATCH',
      exceptionStatus: 'NONE',
      billableWeightG: 500_000,
    } as Order;

    expect(validateDispatchBatch([baseOrder], 500_000).valid).toBe(true);
    expect(
      validateDispatchBatch([{ ...baseOrder, billableWeightG: 500_001 }], 500_000).valid
    ).toBe(false);
  });

  it('allocates pooled freight paise deterministically summing to exact total', () => {
    const alloc = allocatePooledFreightPaise(
      [
        { orderId: 'A', weightG: 250_000 },
        { orderId: 'B', weightG: 200_000 },
        { orderId: 'C', weightG: 300_000 },
      ],
      100_000
    );
    const sum = alloc.reduce((acc, a) => acc + a.freightPaise, 0);
    expect(sum).toBe(100_000);
  });
});
