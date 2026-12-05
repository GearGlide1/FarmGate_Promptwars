import type {
  CropCode,
  Deal,
  Dispatch,
  Hub,
  InspectionRecord,
  Language,
  Listing,
  ListingDraft,
  Order,
  Quote,
  Requirement,
  Role,
  User,
  VehicleOption,
} from '../domain/types';

export interface AuthService {
  getCurrentUser(): Promise<User | null>;
  loginWithPhone(phone: string, role: 'farmer' | 'buyer'): Promise<User>;
  loginDemoRole(role: Role): Promise<User>;
  updateProfile(patch: Partial<Pick<User, 'name' | 'preferredLanguage' | 'locality'>>): Promise<User>;
  logout(): Promise<void>;
}

export interface ListingFilter {
  cropCode?: CropCode | 'all';
  search?: string;
  sortBy?: 'newest' | 'price_desc' | 'price_asc' | 'weight_desc';
  farmerId?: string;
  includeInactive?: boolean;
}

export interface CreateListingInput {
  cropCode: CropCode;
  cropName: string;
  cropNameHi?: string;
  weightKg: number;
  rateRupeesPerKg: number;
  availableDate: string;
  photoUrl?: string;
}

export interface ListingService {
  listListings(filter?: ListingFilter): Promise<Listing[]>;
  getListing(id: string): Promise<Listing>;
  createListing(input: CreateListingInput): Promise<Listing>;
  updateListing(
    id: string,
    patch: Partial<{
      weightKg: number;
      rateRupeesPerKg: number;
      availableDate: string;
      status: Listing['status'];
    }>,
    expectedVersion: number
  ): Promise<Listing>;
}

export interface RequirementFilter {
  cropCode?: CropCode | 'all';
  search?: string;
  sortBy?: 'newest' | 'price_desc' | 'price_asc' | 'weight_desc';
  buyerId?: string;
  includeClosed?: boolean;
}

export interface CreateRequirementInput {
  cropCode: CropCode;
  cropName: string;
  cropNameHi?: string;
  weightKg: number;
  targetRateRupeesPerKg: number;
  deliveryDate: string;
  deliveryAddress: string;
  qualityNotes: string;
}

export interface RequirementService {
  listRequirements(filter?: RequirementFilter): Promise<Requirement[]>;
  getRequirement(id: string): Promise<Requirement>;
  createRequirement(input: CreateRequirementInput): Promise<Requirement>;
  updateRequirement(
    id: string,
    patch: Partial<{
      weightKg: number;
      targetRateRupeesPerKg: number;
      deliveryDate: string;
      qualityNotes: string;
      status: Requirement['status'];
    }>,
    expectedVersion: number
  ): Promise<Requirement>;
}

export interface DealService {
  listDealsForCurrentUser(): Promise<Deal[]>;
  getDeal(id: string): Promise<Deal>;
  createOrGetDeal(input: { listingId?: string; requirementId?: string }): Promise<Deal>;
  submitOffer(
    dealId: string,
    input: {
      rateRupeesPerKg: number;
      weightKg: number;
      hubArrivalWindow?: string;
      deliveryWindow?: string;
      note?: string;
    },
    expectedVersion: number
  ): Promise<Deal>;
  acceptLatestOffer(dealId: string, expectedVersion: number): Promise<{ deal: Deal; quote: Quote }>;
  withdrawDeal(dealId: string): Promise<Deal>;
}

export interface OrderService {
  getQuote(quoteId: string): Promise<Quote>;
  confirmQuote(quoteId: string): Promise<{ quote: Quote; order?: Order }>;
  listOrders(): Promise<Order[]>;
  getOrder(orderId: string): Promise<Order>;
  updateFarmerTransportExpense(orderId: string, expenseRupees: number): Promise<Order>;
  confirmWeightAmendment(orderId: string): Promise<Order>;
  raiseException(orderId: string, status: 'DISPUTED' | 'ON_HOLD', reason: string): Promise<Order>;
}

export interface ReceiveAndInspectInput {
  receivedWeightKg: number;
  rejectedWeightKg: number;
  freshness: InspectionRecord['freshness'];
  damage: InspectionRecord['damage'];
  grade: InspectionRecord['grade'];
  observations: string;
  photoUrls: string[];
  aiDraftUsed: boolean;
  inspectorName: string;
}

export interface HubService {
  getAssignedHub(): Promise<Hub>;
  getVehicles(): Promise<VehicleOption[]>;
  listHubOrders(): Promise<Order[]>;
  listDispatches(): Promise<Dispatch[]>;
  receiveAndApproveInspection(orderId: string, input: ReceiveAndInspectInput): Promise<Order>;
  markReadyForDispatch(orderId: string): Promise<Order>;
  dispatchOrders(input: {
    orderIds: string[];
    vehicleId: string;
    driverNote?: string;
  }): Promise<Dispatch>;
  markDelivered(
    orderId: string,
    input: { recipientAck: string; deliveryReference?: string }
  ): Promise<Order>;
  recordDemoSettlement(orderId: string): Promise<Order>;
  resolveExcessDisposition(orderId: string, note: string): Promise<Order>;
}

export interface MediaService {
  uploadProducePhoto(file: File): Promise<string>;
}

export interface AiService {
  extractListingFromVoice(
    scenario: 'success_onion' | 'partial_tomato' | 'error_unclear',
    businessDate: string
  ): Promise<ListingDraft>;
  transcribeAndExtractListing?(audioBlob: Blob, businessDate: string): Promise<ListingDraft>;
  draftInspectionObservations(input: {
    cropName: string;
    freshness: InspectionRecord['freshness'];
    damage: InspectionRecord['damage'];
    grade: InspectionRecord['grade'];
  }): Promise<string>;
}

export interface DemoControlService {
  getBusinessDate(): string;
  setBusinessDate(dateStr: string): void;
  resetDemo(): void;
  getSimulateNextError(): boolean;
  setSimulateNextError(val: boolean): void;
  getLanguage(): Language;
  setLanguage(lang: Language): void;
}
