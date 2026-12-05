import type { Order, OrderStage } from './types';

export interface StageDefinition {
  code: OrderStage;
  stepNumber: number;
  labelEn: string;
  labelHi: string;
}

export const ORDER_STAGES: StageDefinition[] = [
  { code: 'CONFIRMED', stepNumber: 1, labelEn: 'Order confirmed', labelHi: 'ऑर्डर पक्का हुआ' },
  { code: 'AWAITING_HUB', stepNumber: 2, labelEn: 'Awaiting arrival at hub', labelHi: 'हब पर आने की प्रतीक्षा' },
  { code: 'RECEIVED_AT_HUB', stepNumber: 3, labelEn: 'Received at hub', labelHi: 'हब पर प्राप्त हुआ' },
  { code: 'QUALITY_CHECKED', stepNumber: 4, labelEn: 'Quality check completed', labelHi: 'गुणवत्ता जाँच पूरी' },
  { code: 'READY_FOR_DISPATCH', stepNumber: 5, labelEn: 'Ready for dispatch', labelHi: 'डिस्पैच के लिए तैयार' },
  { code: 'OUT_FOR_DELIVERY', stepNumber: 6, labelEn: 'Out for delivery', labelHi: 'डिलीवरी के लिए निकला' },
  { code: 'DELIVERED', stepNumber: 7, labelEn: 'Delivered', labelHi: 'डिलीवर हुआ' },
  { code: 'PAYMENT_SETTLED', stepNumber: 8, labelEn: 'Payment settled (Demo)', labelHi: 'भुगतान पूरा (Demo)' },
];

export function getStageIndex(stage: OrderStage): number {
  return ORDER_STAGES.findIndex((s) => s.code === stage);
}

export function canTransitionStage(current: OrderStage, next: OrderStage): boolean {
  const currentIdx = getStageIndex(current);
  const nextIdx = getStageIndex(next);
  if (currentIdx === -1 || nextIdx === -1) return false;
  return nextIdx === currentIdx + 1;
}

export interface WeightValidationResult {
  valid: boolean;
  acceptedWeightG?: number;
  error?: string;
}

export function validateInspectionWeights(
  receivedWeightG: number,
  rejectedWeightG: number
): WeightValidationResult {
  if (!Number.isInteger(receivedWeightG) || receivedWeightG <= 0) {
    return { valid: false, error: 'Received weight must be greater than 0 kg.' };
  }
  if (!Number.isInteger(rejectedWeightG) || rejectedWeightG < 0) {
    return { valid: false, error: 'Rejected weight cannot be negative.' };
  }
  if (rejectedWeightG > receivedWeightG) {
    return {
      valid: false,
      error: 'Rejected weight cannot exceed received weight.',
    };
  }
  return {
    valid: true,
    acceptedWeightG: receivedWeightG - rejectedWeightG,
  };
}

export interface DispatchValidationResult {
  valid: boolean;
  totalWeightG: number;
  error?: string;
}

export function validateDispatchBatch(
  orders: Order[],
  vehicleCapacityG: number
): DispatchValidationResult {
  if (orders.length === 0) {
    return { valid: false, totalWeightG: 0, error: 'Select at least one ready order to dispatch.' };
  }
  if (orders.length > 20) {
    return { valid: false, totalWeightG: 0, error: 'Maximum 20 orders can be pooled in one dispatch.' };
  }

  let totalWeightG = 0;
  for (const order of orders) {
    if (order.stage !== 'READY_FOR_DISPATCH') {
      return {
        valid: false,
        totalWeightG,
        error: `Order ${order.id} is not ready for dispatch (current stage: ${order.stage}).`,
      };
    }
    if (order.exceptionStatus !== 'NONE') {
      return {
        valid: false,
        totalWeightG,
        error: `Order ${order.id} has an active exception (${order.exceptionStatus}) and cannot be dispatched.`,
      };
    }
    if (order.dispatchId) {
      return {
        valid: false,
        totalWeightG,
        error: `Order ${order.id} is already allocated to a dispatch.`,
      };
    }
    if (order.amendment && order.amendment.status === 'pending') {
      return {
        valid: false,
        totalWeightG,
        error: `Order ${order.id} has a pending weight amendment awaiting confirmation.`,
      };
    }
    totalWeightG += order.billableWeightG;
  }

  if (totalWeightG > vehicleCapacityG) {
    return {
      valid: false,
      totalWeightG,
      error: `Selected load (${(totalWeightG / 1000).toFixed(3).replace(/\.?0+$/, '')} kg) exceeds vehicle capacity (${vehicleCapacityG / 1000} kg).`,
    };
  }

  return { valid: true, totalWeightG };
}
