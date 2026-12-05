export type Role = 'farmer' | 'buyer' | 'hub';

export type Language = 'hi' | 'en';

export type CropCode = 'onion' | 'potato' | 'tomato' | 'cauliflower' | 'other';

export interface User {
  id: string;
  name: string;
  nameHi: string;
  phone: string;
  role: Role;
  preferredLanguage: Language;
  locality: string;
  localityHi: string;
  initials: string;
  hubId?: string;
}

export interface Hub {
  id: string;
  name: string;
  nameHi: string;
  address: string;
  addressHi: string;
  operatingHours: string;
  operatingHoursHi: string;
  distanceKm: number;
}

export type ListingStatus = 'active' | 'paused' | 'unavailable' | 'sold';

export interface Listing {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerNameHi: string;
  locality: string;
  localityHi: string;
  cropCode: CropCode;
  cropName: string;
  cropNameHi: string;
  offeredWeightG: number;
  remainingWeightG: number;
  reservedWeightG: number;
  ratePaisePerKg: number;
  availableDate: string; // YYYY-MM-DD in Asia/Kolkata
  status: ListingStatus;
  photoUrl?: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type RequirementStatus = 'open' | 'negotiating' | 'closed' | 'fulfilled';

export interface Requirement {
  id: string;
  buyerId: string;
  buyerName: string;
  locality: string;
  localityHi: string;
  deliveryAddress: string;
  cropCode: CropCode;
  cropName: string;
  cropNameHi: string;
  requiredWeightG: number;
  remainingWeightG: number;
  targetRatePaisePerKg: number;
  deliveryDate: string; // YYYY-MM-DD
  qualityNotes: string;
  status: RequirementStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface DealOffer {
  id: string;
  dealId: string;
  sequence: number;
  authorId: string;
  authorRole: 'farmer' | 'buyer';
  authorName: string;
  ratePaisePerKg: number;
  weightG: number;
  hubArrivalWindow: string;
  deliveryWindow: string;
  note?: string;
  createdAt: string;
}

export type DealStatus = 'negotiating' | 'accepted' | 'withdrawn' | 'converted';

export interface Deal {
  id: string;
  listingId?: string;
  requirementId?: string;
  farmerId: string;
  farmerName: string;
  farmerNameHi: string;
  buyerId: string;
  buyerName: string;
  buyerLocality: string;
  buyerLocalityHi: string;
  cropCode: CropCode;
  cropName: string;
  cropNameHi: string;
  qualityExpectations?: string;
  currentOfferVersion: number;
  offers: DealOffer[];
  status: DealStatus;
  activeQuoteId?: string;
  updatedAt: string;
}

export type QuoteStatus = 'pending' | 'confirmed' | 'expired' | 'superseded';

export interface Quote {
  id: string;
  dealId: string;
  version: number;
  cropCode: CropCode;
  cropName: string;
  cropNameHi: string;
  farmerId: string;
  farmerName: string;
  buyerId: string;
  buyerName: string;
  hubId: string;
  agreedWeightG: number;
  ratePaisePerKg: number;
  serviceFeeBasisPoints: number;
  deliveryFeePaise: number;
  produceValuePaise: number;
  serviceFeePaise: number;
  buyerTotalPaise: number;
  hubArrivalSchedule: string;
  buyerDeliveryWindow: string;
  farmerConfirmedAt?: string;
  buyerConfirmedAt?: string;
  expiresAt: string;
  orderId?: string;
  status: QuoteStatus;
}

export type OrderStage =
  | 'CONFIRMED'
  | 'AWAITING_HUB'
  | 'RECEIVED_AT_HUB'
  | 'QUALITY_CHECKED'
  | 'READY_FOR_DISPATCH'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'PAYMENT_SETTLED';

export type ExceptionStatus = 'NONE' | 'ON_HOLD' | 'DISPUTED' | 'CANCELLED';

export interface OrderEvent {
  id: string;
  orderId: string;
  actorId: string;
  actorRole: Role | 'system';
  actorName: string;
  command: string;
  previousStage: OrderStage | null;
  nextStage: OrderStage;
  reason: string;
  timestamp: string;
}

export interface InspectionRecord {
  id: string;
  revision: number;
  receivedWeightG: number;
  rejectedWeightG: number;
  acceptedWeightG: number;
  freshness: 'Fresh' | 'Moderate' | 'Fair';
  damage: 'None' | 'Minor bruising' | 'Sprouting/Moisture';
  grade: 'Grade A' | 'Grade B' | 'Mixed';
  observations: string;
  photoUrls: string[];
  aiDraftUsed: boolean;
  inspectorName: string;
  approvedAt: string;
}

export interface WeightAmendment {
  id: string;
  orderId: string;
  type: 'SHORTFALL' | 'EXCESS' | 'FULL_REJECTION';
  originalWeightG: number;
  revisedWeightG: number;
  excessWeightG: number;
  ratePaisePerKg: number;
  produceValuePaise: number;
  serviceFeePaise: number;
  deliveryFeePaise: number;
  buyerTotalPaise: number;
  farmerConfirmedAt?: string;
  buyerConfirmedAt?: string;
  status: 'pending' | 'approved' | 'resolved';
  dispositionNote?: string;
}

export interface OrderSettlement {
  amountPaise: number;
  mode: 'demo';
  actorName: string;
  settledAt: string;
}

export interface Order {
  id: string;
  quoteId: string;
  dealId: string;
  listingId?: string;
  requirementId?: string;
  farmerId: string;
  farmerName: string;
  farmerNameHi: string;
  buyerId: string;
  buyerName: string;
  buyerLocality: string;
  buyerLocalityHi: string;
  deliveryAddress: string;
  hubId: string;
  cropCode: CropCode;
  cropName: string;
  cropNameHi: string;
  agreedWeightG: number;
  billableWeightG: number;
  ratePaisePerKg: number;
  serviceFeeBasisPoints: number;
  deliveryFeePaise: number;
  produceValuePaise: number;
  serviceFeePaise: number;
  buyerTotalPaise: number;
  farmerTransportExpensePaise: number;
  hubArrivalSchedule: string;
  buyerDeliveryWindow: string;
  stage: OrderStage;
  exceptionStatus: ExceptionStatus;
  exceptionReason?: string;
  inspection?: InspectionRecord;
  amendment?: WeightAmendment;
  dispatchId?: string;
  deliveryReference?: string;
  recipientAck?: string;
  deliveredAt?: string;
  settlement?: OrderSettlement;
  events: OrderEvent[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleOption {
  id: string;
  name: string;
  nameHi: string;
  capacityG: number;
  sampleFreightPaise: number;
}

export interface DispatchAllocation {
  orderId: string;
  weightG: number;
  freightPaise: number;
}

export interface Dispatch {
  id: string;
  hubId: string;
  vehicleId: string;
  vehicleName: string;
  capacityG: number;
  totalAllocatedG: number;
  orderIds: string[];
  allocations: DispatchAllocation[];
  driverNote: string;
  dispatchedAt: string;
  status: 'dispatched' | 'delivered';
}

export interface ListingDraft {
  cropCode: CropCode | null;
  cropName: string | null;
  quantityKg: number | null;
  pricePerKg: number | null;
  availableDate: string | null;
  missingFields: string[];
  warnings: string[];
  transcript?: string;
}

export type ServiceErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'TIMEOUT'
  | 'NETWORK_ERROR';

export interface ServiceError {
  code: ServiceErrorCode;
  messageKey: string;
  message: string;
  fieldErrors?: Record<string, string>;
  retryable: boolean;
}

export class AppServiceError extends Error {
  public readonly detail: ServiceError;

  constructor(detail: ServiceError) {
    super(detail.message);
    this.name = 'AppServiceError';
    this.detail = detail;
  }
}
