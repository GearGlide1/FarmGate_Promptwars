import {
  allocatePooledFreightPaise,
  computeOrderTotals,
  DEMO_DELIVERY_FEE_PAISE,
  DEMO_SERVICE_FEE_BPS,
  parseKgToGrams,
  parseRupeesToPaise,
} from '../../domain/money';
import {
  canTransitionStage,
  validateDispatchBatch,
  validateInspectionWeights,
} from '../../domain/orderLifecycle';
import {
  AppServiceError,
  type CropCode,
  type Deal,
  type Dispatch,
  type Hub,
  type Language,
  type Listing,
  type ListingDraft,
  type Order,
  type Quote,
  type Requirement,
  type Role,
  type User,
  type VehicleOption,
} from '../../domain/types';
import type {
  AiService,
  AuthService,
  CreateListingInput,
  CreateRequirementInput,
  DealService,
  DemoControlService,
  HubService,
  ListingFilter,
  ListingService,
  MediaService,
  OrderService,
  ReceiveAndInspectInput,
  RequirementFilter,
  RequirementService,
} from '../contracts';
import { mockStore } from './mockStore';
import { addDays } from './seedData';

function nowTimestamp(): string {
  return new Date().toISOString();
}

function consumeSimulatedErrorIfArmed(): void {
  const state = mockStore.getState();
  if (state.simulateNextError) {
    mockStore.update((draft) => {
      draft.simulateNextError = false;
    });
    throw new AppServiceError({
      code: 'NETWORK_ERROR',
      messageKey: 'error.simulated_network',
      message: 'Temporary connection issue (simulated). Your form inputs are preserved — please retry.',
      retryable: true,
    });
  }
}

function requireCurrentUser(): User {
  const state = mockStore.getState();
  if (!state.currentUserId || !state.users[state.currentUserId]) {
    throw new AppServiceError({
      code: 'UNAUTHORIZED',
      messageKey: 'error.unauthorized',
      message: 'Please sign in to continue.',
      retryable: false,
    });
  }
  return state.users[state.currentUserId];
}

function getCropNames(cropCode: CropCode, customName: string, customNameHi?: string): { name: string; nameHi: string } {
  switch (cropCode) {
    case 'onion':
      return { name: 'Onion', nameHi: 'प्याज' };
    case 'potato':
      return { name: 'Potato', nameHi: 'आलू' };
    case 'tomato':
      return { name: 'Tomato', nameHi: 'टमाटर' };
    case 'cauliflower':
      return { name: 'Cauliflower', nameHi: 'गोभी' };
    default:
      return { name: customName.trim(), nameHi: (customNameHi || customName).trim() };
  }
}

export const mockAuthService: AuthService = {
  async getCurrentUser(): Promise<User | null> {
    const state = mockStore.getState();
    if (!state.currentUserId) return null;
    return state.users[state.currentUserId] || null;
  },

  async loginWithPhone(phone: string, role: 'farmer' | 'buyer'): Promise<User> {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length !== 10) {
      throw new AppServiceError({
        code: 'VALIDATION_ERROR',
        messageKey: 'error.invalid_phone',
        message: 'Please enter a valid 10-digit mobile number.',
        fieldErrors: { phone: 'Enter 10 digits' },
        retryable: false,
      });
    }
    const targetUserId = role === 'farmer' ? 'user-rajesh' : 'user-green-valley';
    mockStore.update((draft) => {
      draft.currentUserId = targetUserId;
      draft.language = draft.users[targetUserId].preferredLanguage;
    });
    return mockStore.getState().users[targetUserId];
  },

  async loginDemoRole(role: Role): Promise<User> {
    const map: Record<Role, string> = {
      farmer: 'user-rajesh',
      buyer: 'user-green-valley',
      hub: 'user-hub-op',
    };
    const targetId = map[role];
    mockStore.update((draft) => {
      draft.currentUserId = targetId;
      draft.language = draft.users[targetId].preferredLanguage;
    });
    return mockStore.getState().users[targetId];
  },

  async updateProfile(patch): Promise<User> {
    const user = requireCurrentUser();
    mockStore.update((draft) => {
      const target = draft.users[user.id];
      if (patch.name !== undefined && patch.name.trim()) {
        target.name = patch.name.trim();
      }
      if (patch.locality !== undefined && patch.locality.trim()) {
        target.locality = patch.locality.trim();
      }
      if (patch.preferredLanguage !== undefined) {
        target.preferredLanguage = patch.preferredLanguage;
        draft.language = patch.preferredLanguage;
      }
    });
    return mockStore.getState().users[user.id];
  },

  async logout(): Promise<void> {
    mockStore.update((draft) => {
      draft.currentUserId = null;
    });
  },
};

export const mockListingService: ListingService = {
  async listListings(filter?: ListingFilter): Promise<Listing[]> {
    const state = mockStore.getState();
    let items = Object.values(state.listings);
    if (!filter?.includeInactive) {
      items = items.filter((l) => l.status === 'active' && l.remainingWeightG > 0);
    }
    if (filter?.farmerId) {
      items = items.filter((l) => l.farmerId === filter.farmerId);
    }
    if (filter?.cropCode && filter.cropCode !== 'all') {
      items = items.filter((l) => l.cropCode === filter.cropCode);
    }
    if (filter?.search && filter.search.trim()) {
      const q = filter.search.trim().toLowerCase();
      items = items.filter(
        (l) =>
          l.cropName.toLowerCase().includes(q) ||
          l.cropNameHi.toLowerCase().includes(q) ||
          l.locality.toLowerCase().includes(q) ||
          l.farmerName.toLowerCase().includes(q)
      );
    }
    switch (filter?.sortBy) {
      case 'price_desc':
        items.sort((a, b) => b.ratePaisePerKg - a.ratePaisePerKg);
        break;
      case 'price_asc':
        items.sort((a, b) => a.ratePaisePerKg - b.ratePaisePerKg);
        break;
      case 'weight_desc':
        items.sort((a, b) => b.remainingWeightG - a.remainingWeightG);
        break;
      default:
        items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return items;
  },

  async getListing(id: string): Promise<Listing> {
    const found = mockStore.getState().listings[id];
    if (!found) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.listing_not_found',
        message: 'Listing not found.',
        retryable: false,
      });
    }
    return found;
  },

  async createListing(input: CreateListingInput): Promise<Listing> {
    consumeSimulatedErrorIfArmed();
    const user = requireCurrentUser();
    if (user.role !== 'farmer') {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.forbidden',
        message: 'Only farmers can create produce listings.',
        retryable: false,
      });
    }

    const weightG = parseKgToGrams(input.weightKg);
    const ratePaise = parseRupeesToPaise(input.rateRupeesPerKg);
    const fieldErrors: Record<string, string> = {};
    if (!weightG || weightG <= 0) fieldErrors.weightKg = 'Enter a valid quantity > 0 kg';
    if (!ratePaise || ratePaise <= 0) fieldErrors.rateRupeesPerKg = 'Enter a valid rate > ₹0/kg';
    if (!input.availableDate) fieldErrors.availableDate = 'Select an availability date';
    if (input.cropCode === 'other' && !input.cropName.trim()) {
      fieldErrors.cropName = 'Enter the crop name';
    }
    if (Object.keys(fieldErrors).length > 0) {
      throw new AppServiceError({
        code: 'VALIDATION_ERROR',
        messageKey: 'error.validation',
        message: 'Please check the highlighted listing fields.',
        fieldErrors,
        retryable: false,
      });
    }

    const names = getCropNames(input.cropCode, input.cropName, input.cropNameHi);
    const id = `listing-${Date.now()}`;
    const now = nowTimestamp();
    const listing: Listing = {
      id,
      farmerId: user.id,
      farmerName: user.name,
      farmerNameHi: user.nameHi,
      locality: user.locality,
      localityHi: user.localityHi,
      cropCode: input.cropCode,
      cropName: names.name,
      cropNameHi: names.nameHi,
      offeredWeightG: weightG!,
      remainingWeightG: weightG!,
      reservedWeightG: 0,
      ratePaisePerKg: ratePaise!,
      availableDate: input.availableDate,
      status: 'active',
      photoUrl: input.photoUrl,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    mockStore.update((draft) => {
      draft.listings[id] = listing;
    });
    return listing;
  },

  async updateListing(id, patch, expectedVersion): Promise<Listing> {
    consumeSimulatedErrorIfArmed();
    const user = requireCurrentUser();
    const existing = mockStore.getState().listings[id];
    if (!existing) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.listing_not_found',
        message: 'Listing not found.',
        retryable: false,
      });
    }
    if (existing.farmerId !== user.id) {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.forbidden',
        message: 'You can only edit your own listings.',
        retryable: false,
      });
    }
    if (existing.version !== expectedVersion) {
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.version_conflict',
        message: 'This listing was updated elsewhere. Refresh and try again.',
        retryable: true,
      });
    }

    mockStore.update((draft) => {
      const target = draft.listings[id];
      if (patch.weightKg !== undefined) {
        const newG = parseKgToGrams(patch.weightKg);
        if (!newG || newG < target.reservedWeightG) {
          throw new AppServiceError({
            code: 'VALIDATION_ERROR',
            messageKey: 'error.invalid_weight',
            message: 'Quantity cannot be less than already reserved stock.',
            retryable: false,
          });
        }
        target.offeredWeightG = newG;
        target.remainingWeightG = newG - target.reservedWeightG;
      }
      if (patch.rateRupeesPerKg !== undefined) {
        const newRate = parseRupeesToPaise(patch.rateRupeesPerKg);
        if (!newRate || newRate <= 0) {
          throw new AppServiceError({
            code: 'VALIDATION_ERROR',
            messageKey: 'error.invalid_rate',
            message: 'Rate must be greater than ₹0.',
            retryable: false,
          });
        }
        target.ratePaisePerKg = newRate;
      }
      if (patch.availableDate !== undefined) {
        target.availableDate = patch.availableDate;
      }
      if (patch.status !== undefined) {
        target.status = patch.status;
      }
      target.version += 1;
      target.updatedAt = nowTimestamp();
    });

    return mockStore.getState().listings[id];
  },
};

export const mockRequirementService: RequirementService = {
  async listRequirements(filter?: RequirementFilter): Promise<Requirement[]> {
    const state = mockStore.getState();
    let items = Object.values(state.requirements);
    if (!filter?.includeClosed) {
      items = items.filter((r) => (r.status === 'open' || r.status === 'negotiating') && r.remainingWeightG > 0);
    }
    if (filter?.buyerId) {
      items = items.filter((r) => r.buyerId === filter.buyerId);
    }
    if (filter?.cropCode && filter.cropCode !== 'all') {
      items = items.filter((r) => r.cropCode === filter.cropCode);
    }
    if (filter?.search && filter.search.trim()) {
      const q = filter.search.trim().toLowerCase();
      items = items.filter(
        (r) =>
          r.cropName.toLowerCase().includes(q) ||
          r.cropNameHi.toLowerCase().includes(q) ||
          r.locality.toLowerCase().includes(q) ||
          r.buyerName.toLowerCase().includes(q)
      );
    }
    switch (filter?.sortBy) {
      case 'price_desc':
        items.sort((a, b) => b.targetRatePaisePerKg - a.targetRatePaisePerKg);
        break;
      case 'price_asc':
        items.sort((a, b) => a.targetRatePaisePerKg - b.targetRatePaisePerKg);
        break;
      case 'weight_desc':
        items.sort((a, b) => b.remainingWeightG - a.remainingWeightG);
        break;
      default:
        items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return items;
  },

  async getRequirement(id: string): Promise<Requirement> {
    const found = mockStore.getState().requirements[id];
    if (!found) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.requirement_not_found',
        message: 'Requirement not found.',
        retryable: false,
      });
    }
    return found;
  },

  async createRequirement(input: CreateRequirementInput): Promise<Requirement> {
    consumeSimulatedErrorIfArmed();
    const user = requireCurrentUser();
    if (user.role !== 'buyer') {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.forbidden',
        message: 'Only buyers can post bulk requirements.',
        retryable: false,
      });
    }

    const weightG = parseKgToGrams(input.weightKg);
    const ratePaise = parseRupeesToPaise(input.targetRateRupeesPerKg);
    const fieldErrors: Record<string, string> = {};
    if (!weightG || weightG <= 0) fieldErrors.weightKg = 'Enter a valid quantity > 0 kg';
    if (!ratePaise || ratePaise <= 0) fieldErrors.targetRateRupeesPerKg = 'Enter a valid target rate > ₹0/kg';
    if (!input.deliveryDate) fieldErrors.deliveryDate = 'Select required delivery date';
    if (!input.deliveryAddress.trim()) fieldErrors.deliveryAddress = 'Enter delivery address';
    if (input.cropCode === 'other' && !input.cropName.trim()) {
      fieldErrors.cropName = 'Enter the produce name';
    }
    if (Object.keys(fieldErrors).length > 0) {
      throw new AppServiceError({
        code: 'VALIDATION_ERROR',
        messageKey: 'error.validation',
        message: 'Please check the highlighted requirement fields.',
        fieldErrors,
        retryable: false,
      });
    }

    const names = getCropNames(input.cropCode, input.cropName, input.cropNameHi);
    const id = `req-${Date.now()}`;
    const now = nowTimestamp();
    const req: Requirement = {
      id,
      buyerId: user.id,
      buyerName: user.name,
      locality: user.locality,
      localityHi: user.localityHi,
      deliveryAddress: input.deliveryAddress.trim(),
      cropCode: input.cropCode,
      cropName: names.name,
      cropNameHi: names.nameHi,
      requiredWeightG: weightG!,
      remainingWeightG: weightG!,
      targetRatePaisePerKg: ratePaise!,
      deliveryDate: input.deliveryDate,
      qualityNotes: input.qualityNotes.trim(),
      status: 'open',
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    mockStore.update((draft) => {
      draft.requirements[id] = req;
    });
    return req;
  },

  async updateRequirement(id, patch, expectedVersion): Promise<Requirement> {
    consumeSimulatedErrorIfArmed();
    const user = requireCurrentUser();
    const existing = mockStore.getState().requirements[id];
    if (!existing) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.requirement_not_found',
        message: 'Requirement not found.',
        retryable: false,
      });
    }
    if (existing.buyerId !== user.id) {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.forbidden',
        message: 'You can only edit your own requirements.',
        retryable: false,
      });
    }
    if (existing.version !== expectedVersion) {
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.version_conflict',
        message: 'Requirement changed. Refresh and retry.',
        retryable: true,
      });
    }

    mockStore.update((draft) => {
      const target = draft.requirements[id];
      if (patch.weightKg !== undefined) {
        const w = parseKgToGrams(patch.weightKg);
        if (!w || w <= 0) {
          throw new AppServiceError({
            code: 'VALIDATION_ERROR',
            messageKey: 'error.invalid_weight',
            message: 'Quantity must be > 0 kg.',
            retryable: false,
          });
        }
        target.requiredWeightG = w;
        target.remainingWeightG = w;
      }
      if (patch.targetRateRupeesPerKg !== undefined) {
        const r = parseRupeesToPaise(patch.targetRateRupeesPerKg);
        if (!r || r <= 0) {
          throw new AppServiceError({
            code: 'VALIDATION_ERROR',
            messageKey: 'error.invalid_rate',
            message: 'Rate must be > ₹0.',
            retryable: false,
          });
        }
        target.targetRatePaisePerKg = r;
      }
      if (patch.deliveryDate !== undefined) target.deliveryDate = patch.deliveryDate;
      if (patch.qualityNotes !== undefined) target.qualityNotes = patch.qualityNotes;
      if (patch.status !== undefined) target.status = patch.status;
      target.version += 1;
      target.updatedAt = nowTimestamp();
    });
    return mockStore.getState().requirements[id];
  },
};

export const mockDealService: DealService = {
  async listDealsForCurrentUser(): Promise<Deal[]> {
    const user = requireCurrentUser();
    return Object.values(mockStore.getState().deals).filter(
      (d) => d.farmerId === user.id || d.buyerId === user.id
    );
  },

  async getDeal(id: string): Promise<Deal> {
    const user = requireCurrentUser();
    const deal = mockStore.getState().deals[id];
    if (!deal) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.deal_not_found',
        message: 'Negotiation not found.',
        retryable: false,
      });
    }
    if (user.role !== 'hub' && deal.farmerId !== user.id && deal.buyerId !== user.id) {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.forbidden',
        message: 'You do not have access to this negotiation.',
        retryable: false,
      });
    }
    return deal;
  },

  async createOrGetDeal(input: { listingId?: string; requirementId?: string }): Promise<Deal> {
    const user = requireCurrentUser();
    const state = mockStore.getState();

    // Check existing deal matching listingId or requirementId for current user
    const existing = Object.values(state.deals).find((d) => {
      if (input.listingId && d.listingId === input.listingId && (d.buyerId === user.id || d.farmerId === user.id)) {
        return true;
      }
      if (input.requirementId && d.requirementId === input.requirementId && (d.farmerId === user.id || d.buyerId === user.id)) {
        return true;
      }
      return false;
    });
    if (existing) return existing;

    const now = nowTimestamp();
    if (input.requirementId) {
      const req = state.requirements[input.requirementId];
      if (!req) {
        throw new AppServiceError({
          code: 'NOT_FOUND',
          messageKey: 'error.requirement_not_found',
          message: 'Requirement not found.',
          retryable: false,
        });
      }
      // Match farmer's active listing if available
      const matchingListing = Object.values(state.listings).find(
        (l) => l.farmerId === user.id && l.cropCode === req.cropCode && l.status === 'active'
      );
      const id = `deal-${Date.now()}`;
      const newDeal: Deal = {
        id,
        listingId: matchingListing?.id,
        requirementId: req.id,
        farmerId: user.id,
        farmerName: user.name,
        farmerNameHi: user.nameHi,
        buyerId: req.buyerId,
        buyerName: req.buyerName,
        buyerLocality: req.locality,
        buyerLocalityHi: req.localityHi,
        cropCode: req.cropCode,
        cropName: req.cropName,
        cropNameHi: req.cropNameHi,
        qualityExpectations: req.qualityNotes,
        currentOfferVersion: 1,
        status: 'negotiating',
        updatedAt: now,
        offers: [
          {
            id: `offer-${Date.now()}-1`,
            dealId: id,
            sequence: 1,
            authorId: req.buyerId,
            authorRole: 'buyer',
            authorName: req.buyerName,
            ratePaisePerKg: req.targetRatePaisePerKg,
            weightG: req.remainingWeightG,
            hubArrivalWindow: 'Tomorrow, 10:00 AM',
            deliveryWindow: 'Tomorrow, 4:00 PM – 6:00 PM',
            note: 'Buyer target requirement rate.',
            createdAt: now,
          },
        ],
      };
      mockStore.update((draft) => {
        draft.deals[id] = newDeal;
      });
      return newDeal;
    }

    if (input.listingId) {
      const listing = state.listings[input.listingId];
      if (!listing) {
        throw new AppServiceError({
          code: 'NOT_FOUND',
          messageKey: 'error.listing_not_found',
          message: 'Listing not found.',
          retryable: false,
        });
      }
      const matchingReq = Object.values(state.requirements).find(
        (r) => r.buyerId === user.id && r.cropCode === listing.cropCode && r.status !== 'closed'
      );
      const id = `deal-${Date.now()}`;
      const newDeal: Deal = {
        id,
        listingId: listing.id,
        requirementId: matchingReq?.id,
        farmerId: listing.farmerId,
        farmerName: listing.farmerName,
        farmerNameHi: listing.farmerNameHi,
        buyerId: user.id,
        buyerName: user.name,
        buyerLocality: user.locality,
        buyerLocalityHi: user.localityHi,
        cropCode: listing.cropCode,
        cropName: listing.cropName,
        cropNameHi: listing.cropNameHi,
        qualityExpectations: matchingReq?.qualityNotes || 'Grade A fresh produce',
        currentOfferVersion: 1,
        status: 'negotiating',
        updatedAt: now,
        offers: [
          {
            id: `offer-${Date.now()}-1`,
            dealId: id,
            sequence: 1,
            authorId: listing.farmerId,
            authorRole: 'farmer',
            authorName: listing.farmerName,
            ratePaisePerKg: listing.ratePaisePerKg,
            weightG: listing.remainingWeightG,
            hubArrivalWindow: 'Tomorrow, 10:00 AM',
            deliveryWindow: 'Tomorrow, 4:00 PM – 6:00 PM',
            note: 'Farmer asking rate.',
            createdAt: now,
          },
        ],
      };
      mockStore.update((draft) => {
        draft.deals[id] = newDeal;
      });
      return newDeal;
    }

    throw new AppServiceError({
      code: 'VALIDATION_ERROR',
      messageKey: 'error.missing_reference',
      message: 'Select a listing or requirement to start a negotiation.',
      retryable: false,
    });
  },

  async submitOffer(dealId, input, expectedVersion): Promise<Deal> {
    consumeSimulatedErrorIfArmed();
    const user = requireCurrentUser();
    const deal = mockStore.getState().deals[dealId];
    if (!deal) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.deal_not_found',
        message: 'Negotiation not found.',
        retryable: false,
      });
    }
    if (user.role !== 'farmer' && user.role !== 'buyer') {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.forbidden',
        message: 'Only participants can submit offers.',
        retryable: false,
      });
    }
    if (deal.currentOfferVersion !== expectedVersion) {
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.stale_offer',
        message: 'A newer offer already exists. Review the latest rate before submitting.',
        retryable: true,
      });
    }
    if (deal.status === 'converted' || deal.status === 'withdrawn') {
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.deal_locked',
        message: 'This negotiation is already closed.',
        retryable: false,
      });
    }

    const ratePaise = parseRupeesToPaise(input.rateRupeesPerKg);
    const weightG = parseKgToGrams(input.weightKg);
    if (!ratePaise || ratePaise <= 0 || !weightG || weightG <= 0) {
      throw new AppServiceError({
        code: 'VALIDATION_ERROR',
        messageKey: 'error.invalid_offer',
        message: 'Enter a valid rate (> ₹0) and quantity (> 0 kg).',
        retryable: false,
      });
    }

    const now = nowTimestamp();
    mockStore.update((draft) => {
      const target = draft.deals[dealId];
      const nextSeq = target.currentOfferVersion + 1;
      target.currentOfferVersion = nextSeq;
      target.status = 'negotiating';
      // Supersede any unconfirmed quote
      if (target.activeQuoteId && draft.quotes[target.activeQuoteId]) {
        draft.quotes[target.activeQuoteId].status = 'superseded';
      }
      target.activeQuoteId = undefined;
      target.updatedAt = now;
      target.offers.push({
        id: `offer-${dealId}-${nextSeq}`,
        dealId,
        sequence: nextSeq,
        authorId: user.id,
        authorRole: user.role as 'farmer' | 'buyer',
        authorName: user.name,
        ratePaisePerKg: ratePaise,
        weightG,
        hubArrivalWindow: input.hubArrivalWindow || 'Tomorrow, 10:00 AM',
        deliveryWindow: input.deliveryWindow || 'Tomorrow, 4:00 PM – 6:00 PM',
        note: input.note?.trim(),
        createdAt: now,
      });
    });

    return mockStore.getState().deals[dealId];
  },

  async acceptLatestOffer(dealId, expectedVersion): Promise<{ deal: Deal; quote: Quote }> {
    consumeSimulatedErrorIfArmed();
    const user = requireCurrentUser();
    const state = mockStore.getState();
    const deal = state.deals[dealId];
    if (!deal) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.deal_not_found',
        message: 'Negotiation not found.',
        retryable: false,
      });
    }
    if (deal.currentOfferVersion !== expectedVersion) {
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.stale_offer',
        message: 'Offer version changed. Please refresh and check the latest offer.',
        retryable: true,
      });
    }
    const latestOffer = deal.offers[deal.offers.length - 1];
    if (!latestOffer) {
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.no_offer',
        message: 'No offer available to accept.',
        retryable: false,
      });
    }

    // If quote already exists for this version and isn't superseded/expired, return it
    if (deal.activeQuoteId && state.quotes[deal.activeQuoteId]?.status === 'pending') {
      return { deal, quote: state.quotes[deal.activeQuoteId] };
    }

    const totals = computeOrderTotals({
      billableWeightG: latestOffer.weightG,
      ratePaisePerKg: latestOffer.ratePaisePerKg,
      serviceFeeBasisPoints: DEMO_SERVICE_FEE_BPS,
      deliveryFeePaise: DEMO_DELIVERY_FEE_PAISE,
    });

    const quoteId = dealId === 'deal-fg-001' ? 'quote-fg-001' : `quote-${Date.now()}`;
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const quote: Quote = {
      id: quoteId,
      dealId: deal.id,
      version: deal.currentOfferVersion,
      cropCode: deal.cropCode,
      cropName: deal.cropName,
      cropNameHi: deal.cropNameHi,
      farmerId: deal.farmerId,
      farmerName: deal.farmerName,
      buyerId: deal.buyerId,
      buyerName: deal.buyerName,
      hubId: state.hub.id,
      agreedWeightG: latestOffer.weightG,
      ratePaisePerKg: latestOffer.ratePaisePerKg,
      serviceFeeBasisPoints: DEMO_SERVICE_FEE_BPS,
      deliveryFeePaise: DEMO_DELIVERY_FEE_PAISE,
      produceValuePaise: totals.produceValuePaise,
      serviceFeePaise: totals.serviceFeePaise,
      buyerTotalPaise: totals.buyerTotalPaise,
      hubArrivalSchedule: `${latestOffer.hubArrivalWindow} at FarmGate Hub (Phulwari Sharif, Patna)`,
      buyerDeliveryWindow: latestOffer.deliveryWindow,
      expiresAt,
      status: 'pending',
    };

    mockStore.update((draft) => {
      draft.quotes[quoteId] = quote;
      draft.deals[dealId].status = 'accepted';
      draft.deals[dealId].activeQuoteId = quoteId;
      draft.deals[dealId].updatedAt = nowTimestamp();
    });

    void user;
    return { deal: mockStore.getState().deals[dealId], quote };
  },

  async withdrawDeal(dealId: string): Promise<Deal> {
    const user = requireCurrentUser();
    const deal = mockStore.getState().deals[dealId];
    if (!deal) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.deal_not_found',
        message: 'Negotiation not found.',
        retryable: false,
      });
    }
    if (deal.farmerId !== user.id && deal.buyerId !== user.id) {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.forbidden',
        message: 'Only participants can withdraw.',
        retryable: false,
      });
    }
    if (deal.status === 'converted') {
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.already_ordered',
        message: 'Cannot withdraw after an order is confirmed.',
        retryable: false,
      });
    }
    mockStore.update((draft) => {
      draft.deals[dealId].status = 'withdrawn';
      draft.deals[dealId].updatedAt = nowTimestamp();
    });
    return mockStore.getState().deals[dealId];
  },
};

export const mockOrderService: OrderService = {
  async getQuote(quoteId: string): Promise<Quote> {
    const state = mockStore.getState();
    const quote = state.quotes[quoteId] || Object.values(state.quotes).find((q) => q.dealId === quoteId);
    if (!quote) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.quote_not_found',
        message: 'Quote not found.',
        retryable: false,
      });
    }
    return quote;
  },

  async confirmQuote(quoteId: string): Promise<{ quote: Quote; order?: Order }> {
    consumeSimulatedErrorIfArmed();
    const user = requireCurrentUser();
    const state = mockStore.getState();
    const quote = state.quotes[quoteId];
    if (!quote) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.quote_not_found',
        message: 'Quote not found.',
        retryable: false,
      });
    }
    if (quote.status === 'superseded') {
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.quote_superseded',
        message: 'This quote was superseded by a newer offer.',
        retryable: false,
      });
    }
    if (new Date(quote.expiresAt).getTime() < Date.now()) {
      mockStore.update((draft) => {
        draft.quotes[quoteId].status = 'expired';
      });
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.quote_expired',
        message: 'This quote has expired. Please re-accept the latest offer.',
        retryable: false,
      });
    }
    if (user.id !== quote.farmerId && user.id !== quote.buyerId) {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.forbidden',
        message: 'Only the participating farmer and buyer can confirm this quote.',
        retryable: false,
      });
    }

    // Already confirmed into order
    if (quote.orderId && state.orders[quote.orderId]) {
      return { quote, order: state.orders[quote.orderId] };
    }

    const now = nowTimestamp();
    let createdOrder: Order | undefined;

    mockStore.update((draft) => {
      const targetQuote = draft.quotes[quoteId];
      if (user.id === targetQuote.farmerId && !targetQuote.farmerConfirmedAt) {
        targetQuote.farmerConfirmedAt = now;
      }
      if (user.id === targetQuote.buyerId && !targetQuote.buyerConfirmedAt) {
        targetQuote.buyerConfirmedAt = now;
      }

      if (targetQuote.farmerConfirmedAt && targetQuote.buyerConfirmedAt && !targetQuote.orderId) {
        const deal = draft.deals[targetQuote.dealId];
        // Check listing availability before committing
        if (deal?.listingId && draft.listings[deal.listingId]) {
          const listing = draft.listings[deal.listingId];
          if (listing.remainingWeightG < targetQuote.agreedWeightG) {
            throw new AppServiceError({
              code: 'CONFLICT',
              messageKey: 'error.insufficient_stock',
              message: 'Insufficient remaining listing stock to confirm this order.',
              retryable: false,
            });
          }
          listing.reservedWeightG += targetQuote.agreedWeightG;
          listing.remainingWeightG -= targetQuote.agreedWeightG;
          if (listing.remainingWeightG === 0) {
            listing.status = 'sold';
          }
          listing.version += 1;
          listing.updatedAt = now;
        }
        if (deal?.requirementId && draft.requirements[deal.requirementId]) {
          const req = draft.requirements[deal.requirementId];
          req.remainingWeightG = Math.max(0, req.remainingWeightG - targetQuote.agreedWeightG);
          if (req.remainingWeightG === 0) {
            req.status = 'fulfilled';
          }
          req.version += 1;
          req.updatedAt = now;
        }

        const seq = draft.nextOrderSeq;
        draft.nextOrderSeq += 1;
        const orderId = `FG-${String(seq).padStart(3, '0')}`;
        // Ensure we don't collide with seeded FG-002
        const finalOrderId = draft.orders[orderId] ? `FG-${String(seq + 10).padStart(3, '0')}` : orderId;

        const buyerUser = draft.users[targetQuote.buyerId];
        const farmerUser = draft.users[targetQuote.farmerId];
        const reqRecord = deal?.requirementId ? draft.requirements[deal.requirementId] : undefined;

        const order: Order = {
          id: finalOrderId,
          quoteId: targetQuote.id,
          dealId: targetQuote.dealId,
          listingId: deal?.listingId,
          requirementId: deal?.requirementId,
          farmerId: targetQuote.farmerId,
          farmerName: targetQuote.farmerName,
          farmerNameHi: farmerUser?.nameHi || targetQuote.farmerName,
          buyerId: targetQuote.buyerId,
          buyerName: targetQuote.buyerName,
          buyerLocality: buyerUser?.locality || 'Patna',
          buyerLocalityHi: buyerUser?.localityHi || 'पटना',
          deliveryAddress: reqRecord?.deliveryAddress || `${targetQuote.buyerName}, Patna`,
          hubId: targetQuote.hubId,
          cropCode: targetQuote.cropCode,
          cropName: targetQuote.cropName,
          cropNameHi: targetQuote.cropNameHi,
          agreedWeightG: targetQuote.agreedWeightG,
          billableWeightG: targetQuote.agreedWeightG,
          ratePaisePerKg: targetQuote.ratePaisePerKg,
          serviceFeeBasisPoints: targetQuote.serviceFeeBasisPoints,
          deliveryFeePaise: targetQuote.deliveryFeePaise,
          produceValuePaise: targetQuote.produceValuePaise,
          serviceFeePaise: targetQuote.serviceFeePaise,
          buyerTotalPaise: targetQuote.buyerTotalPaise,
          farmerTransportExpensePaise: 0,
          hubArrivalSchedule: targetQuote.hubArrivalSchedule,
          buyerDeliveryWindow: targetQuote.buyerDeliveryWindow,
          stage: 'AWAITING_HUB',
          exceptionStatus: 'NONE',
          events: [
            {
              id: `ev-${finalOrderId}-1`,
              orderId: finalOrderId,
              actorId: user.id,
              actorRole: user.role,
              actorName: user.name,
              command: 'CONFIRM_QUOTE',
              previousStage: null,
              nextStage: 'CONFIRMED',
              reason: 'Both farmer and buyer confirmed identical quote terms',
              timestamp: now,
            },
            {
              id: `ev-${finalOrderId}-2`,
              orderId: finalOrderId,
              actorId: 'system',
              actorRole: 'system',
              actorName: 'FarmGate System',
              command: 'SCHEDULE_HUB_ARRIVAL',
              previousStage: 'CONFIRMED',
              nextStage: 'AWAITING_HUB',
              reason: `Scheduled arrival: ${targetQuote.hubArrivalSchedule}`,
              timestamp: now,
            },
          ],
          version: 1,
          createdAt: now,
          updatedAt: now,
        };

        draft.orders[finalOrderId] = order;
        targetQuote.orderId = finalOrderId;
        targetQuote.status = 'confirmed';
        if (deal) {
          deal.status = 'converted';
          deal.updatedAt = now;
        }
        createdOrder = order;
      }
    });

    return { quote: mockStore.getState().quotes[quoteId], order: createdOrder };
  },

  async listOrders(): Promise<Order[]> {
    const user = requireCurrentUser();
    const all = Object.values(mockStore.getState().orders);
    if (user.role === 'hub') {
      return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return all
      .filter((o) => o.farmerId === user.id || o.buyerId === user.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async getOrder(orderId: string): Promise<Order> {
    const user = requireCurrentUser();
    const order = mockStore.getState().orders[orderId];
    if (!order) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.order_not_found',
        message: 'Order not found.',
        retryable: false,
      });
    }
    if (user.role !== 'hub' && order.farmerId !== user.id && order.buyerId !== user.id) {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.forbidden',
        message: 'You do not have access to this order.',
        retryable: false,
      });
    }
    return order;
  },

  async updateFarmerTransportExpense(orderId: string, expenseRupees: number): Promise<Order> {
    const user = requireCurrentUser();
    const order = mockStore.getState().orders[orderId];
    if (!order) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.order_not_found',
        message: 'Order not found.',
        retryable: false,
      });
    }
    if (order.farmerId !== user.id) {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.forbidden',
        message: 'Only the selling farmer can update their private transport estimate.',
        retryable: false,
      });
    }
    const paise = parseRupeesToPaise(expenseRupees);
    if (paise === null || paise < 0) {
      throw new AppServiceError({
        code: 'VALIDATION_ERROR',
        messageKey: 'error.invalid_expense',
        message: 'Enter a valid non-negative transport expense.',
        retryable: false,
      });
    }
    mockStore.update((draft) => {
      draft.orders[orderId].farmerTransportExpensePaise = paise;
      draft.orders[orderId].updatedAt = nowTimestamp();
    });
    return mockStore.getState().orders[orderId];
  },

  async confirmWeightAmendment(orderId: string): Promise<Order> {
    const user = requireCurrentUser();
    const order = mockStore.getState().orders[orderId];
    if (!order || !order.amendment) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.amendment_not_found',
        message: 'No pending weight amendment found.',
        retryable: false,
      });
    }
    if (user.id !== order.farmerId && user.id !== order.buyerId) {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.forbidden',
        message: 'Only participating farmer or buyer can confirm the amended weight.',
        retryable: false,
      });
    }
    const now = nowTimestamp();
    mockStore.update((draft) => {
      const target = draft.orders[orderId];
      const amend = target.amendment!;
      if (user.id === target.farmerId) amend.farmerConfirmedAt = now;
      if (user.id === target.buyerId) amend.buyerConfirmedAt = now;

      if (amend.farmerConfirmedAt && amend.buyerConfirmedAt && amend.status === 'pending') {
        amend.status = 'approved';
        target.billableWeightG = amend.revisedWeightG;
        target.produceValuePaise = amend.produceValuePaise;
        target.serviceFeePaise = amend.serviceFeePaise;
        target.buyerTotalPaise = amend.buyerTotalPaise;
        if (target.stage === 'QUALITY_CHECKED' && amend.revisedWeightG > 0) {
          target.stage = 'READY_FOR_DISPATCH';
          target.events.push({
            id: `ev-${orderId}-${target.events.length + 1}`,
            orderId,
            actorId: user.id,
            actorRole: user.role,
            actorName: user.name,
            command: 'APPROVE_AMENDMENT',
            previousStage: 'QUALITY_CHECKED',
            nextStage: 'READY_FOR_DISPATCH',
            reason: `Both parties approved shortfall amendment (${amend.revisedWeightG / 1000} kg)`,
            timestamp: now,
          });
        }
      }
      target.version += 1;
      target.updatedAt = now;
    });
    return mockStore.getState().orders[orderId];
  },

  async raiseException(orderId, status, reason): Promise<Order> {
    const user = requireCurrentUser();
    if (!reason.trim()) {
      throw new AppServiceError({
        code: 'VALIDATION_ERROR',
        messageKey: 'error.reason_required',
        message: 'Please provide a reason.',
        retryable: false,
      });
    }
    mockStore.update((draft) => {
      const target = draft.orders[orderId];
      if (!target) return;
      target.exceptionStatus = status;
      target.exceptionReason = reason.trim();
      target.version += 1;
      target.updatedAt = nowTimestamp();
      void user;
    });
    return mockStore.getState().orders[orderId];
  },
};

export const mockHubService: HubService = {
  async getAssignedHub(): Promise<Hub> {
    return mockStore.getState().hub;
  },

  async getVehicles(): Promise<VehicleOption[]> {
    return mockStore.getState().vehicles;
  },

  async listHubOrders(): Promise<Order[]> {
    const user = requireCurrentUser();
    if (user.role !== 'hub') {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.hub_only',
        message: 'Only authorized hub operators can access hub queues.',
        retryable: false,
      });
    }
    return Object.values(mockStore.getState().orders).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  },

  async listDispatches(): Promise<Dispatch[]> {
    return Object.values(mockStore.getState().dispatches).sort((a, b) =>
      b.dispatchedAt.localeCompare(a.dispatchedAt)
    );
  },

  async receiveAndApproveInspection(orderId: string, input: ReceiveAndInspectInput): Promise<Order> {
    consumeSimulatedErrorIfArmed();
    const user = requireCurrentUser();
    if (user.role !== 'hub') {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.hub_only',
        message: 'Only hub operators can approve inspections.',
        retryable: false,
      });
    }
    const order = mockStore.getState().orders[orderId];
    if (!order) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.order_not_found',
        message: 'Order not found.',
        retryable: false,
      });
    }

    const receivedG = parseKgToGrams(input.receivedWeightKg);
    const rejectedG = parseKgToGrams(input.rejectedWeightKg);
    if (receivedG === null || rejectedG === null) {
      throw new AppServiceError({
        code: 'VALIDATION_ERROR',
        messageKey: 'error.invalid_weight',
        message: 'Enter valid weights (up to 3 decimal places).',
        retryable: false,
      });
    }

    const weightCheck = validateInspectionWeights(receivedG, rejectedG);
    if (!weightCheck.valid || weightCheck.acceptedWeightG === undefined) {
      throw new AppServiceError({
        code: 'VALIDATION_ERROR',
        messageKey: 'error.rejected_exceeds_received',
        message: weightCheck.error || 'Invalid inspection weights.',
        fieldErrors: { rejectedWeightKg: weightCheck.error || 'Invalid weight' },
        retryable: false,
      });
    }
    if (!input.inspectorName.trim()) {
      throw new AppServiceError({
        code: 'VALIDATION_ERROR',
        messageKey: 'error.inspector_required',
        message: 'Inspector name is required for human approval.',
        fieldErrors: { inspectorName: 'Inspector name is required' },
        retryable: false,
      });
    }

    const acceptedG = weightCheck.acceptedWeightG;
    const now = nowTimestamp();

    mockStore.update((draft) => {
      const target = draft.orders[orderId];
      const nextRevision = (target.inspection?.revision || 0) + 1;
      target.inspection = {
        id: `insp-${orderId}-${nextRevision}`,
        revision: nextRevision,
        receivedWeightG: receivedG,
        rejectedWeightG: rejectedG,
        acceptedWeightG: acceptedG,
        freshness: input.freshness,
        damage: input.damage,
        grade: input.grade,
        observations: input.observations.trim(),
        photoUrls: input.photoUrls,
        aiDraftUsed: input.aiDraftUsed,
        inspectorName: input.inspectorName.trim(),
        approvedAt: now,
      };

      if (target.stage === 'AWAITING_HUB') {
        target.stage = 'RECEIVED_AT_HUB';
        target.events.push({
          id: `ev-${orderId}-${target.events.length + 1}`,
          orderId,
          actorId: user.id,
          actorRole: 'hub',
          actorName: input.inspectorName.trim(),
          command: 'RECEIVE_AT_HUB',
          previousStage: 'AWAITING_HUB',
          nextStage: 'RECEIVED_AT_HUB',
          reason: `Received ${receivedG / 1000} kg at hub`,
          timestamp: now,
        });
      }

      if (target.stage === 'RECEIVED_AT_HUB') {
        target.stage = 'QUALITY_CHECKED';
        target.events.push({
          id: `ev-${orderId}-${target.events.length + 1}`,
          orderId,
          actorId: user.id,
          actorRole: 'hub',
          actorName: input.inspectorName.trim(),
          command: 'APPROVE_INSPECTION',
          previousStage: 'RECEIVED_AT_HUB',
          nextStage: 'QUALITY_CHECKED',
          reason: `Inspection approved: ${acceptedG / 1000} kg accepted, ${rejectedG / 1000} kg rejected`,
          timestamp: now,
        });
      }

      // Apply TRD Section 2.3 weight-change rules
      if (acceptedG === 0) {
        target.exceptionStatus = 'ON_HOLD';
        target.exceptionReason = 'Full batch rejected at hub inspection. Held for disposition.';
        target.amendment = {
          id: `amend-${orderId}`,
          orderId,
          type: 'FULL_REJECTION',
          originalWeightG: target.agreedWeightG,
          revisedWeightG: 0,
          excessWeightG: 0,
          ratePaisePerKg: target.ratePaisePerKg,
          produceValuePaise: 0,
          serviceFeePaise: 0,
          deliveryFeePaise: target.deliveryFeePaise,
          buyerTotalPaise: 0,
          status: 'pending',
        };
      } else if (acceptedG < target.agreedWeightG) {
        const revisedTotals = computeOrderTotals({
          billableWeightG: acceptedG,
          ratePaisePerKg: target.ratePaisePerKg,
          serviceFeeBasisPoints: target.serviceFeeBasisPoints,
          deliveryFeePaise: target.deliveryFeePaise,
        });
        target.amendment = {
          id: `amend-${orderId}`,
          orderId,
          type: 'SHORTFALL',
          originalWeightG: target.agreedWeightG,
          revisedWeightG: acceptedG,
          excessWeightG: 0,
          ratePaisePerKg: target.ratePaisePerKg,
          produceValuePaise: revisedTotals.produceValuePaise,
          serviceFeePaise: revisedTotals.serviceFeePaise,
          deliveryFeePaise: target.deliveryFeePaise,
          buyerTotalPaise: revisedTotals.buyerTotalPaise,
          status: 'pending',
        };
      } else if (acceptedG > target.agreedWeightG) {
        const excessG = acceptedG - target.agreedWeightG;
        const cappedTotals = computeOrderTotals({
          billableWeightG: target.agreedWeightG,
          ratePaisePerKg: target.ratePaisePerKg,
          serviceFeeBasisPoints: target.serviceFeeBasisPoints,
          deliveryFeePaise: target.deliveryFeePaise,
        });
        target.billableWeightG = target.agreedWeightG;
        target.produceValuePaise = cappedTotals.produceValuePaise;
        target.serviceFeePaise = cappedTotals.serviceFeePaise;
        target.buyerTotalPaise = cappedTotals.buyerTotalPaise;
        target.amendment = {
          id: `amend-${orderId}`,
          orderId,
          type: 'EXCESS',
          originalWeightG: target.agreedWeightG,
          revisedWeightG: target.agreedWeightG,
          excessWeightG: excessG,
          ratePaisePerKg: target.ratePaisePerKg,
          produceValuePaise: cappedTotals.produceValuePaise,
          serviceFeePaise: cappedTotals.serviceFeePaise,
          deliveryFeePaise: target.deliveryFeePaise,
          buyerTotalPaise: cappedTotals.buyerTotalPaise,
          status: 'resolved',
          dispositionNote: `${excessG / 1000} kg unallocated excess recorded for return to farmer.`,
        };
        target.stage = 'READY_FOR_DISPATCH';
        target.events.push({
          id: `ev-${orderId}-${target.events.length + 1}`,
          orderId,
          actorId: user.id,
          actorRole: 'hub',
          actorName: input.inspectorName.trim(),
          command: 'MARK_READY_FOR_DISPATCH',
          previousStage: 'QUALITY_CHECKED',
          nextStage: 'READY_FOR_DISPATCH',
          reason: 'Capped at agreed weight; unallocated excess recorded',
          timestamp: now,
        });
      } else {
        // Exact match: acceptedG === agreedWeightG
        const totals = computeOrderTotals({
          billableWeightG: acceptedG,
          ratePaisePerKg: target.ratePaisePerKg,
          serviceFeeBasisPoints: target.serviceFeeBasisPoints,
          deliveryFeePaise: target.deliveryFeePaise,
        });
        target.billableWeightG = acceptedG;
        target.produceValuePaise = totals.produceValuePaise;
        target.serviceFeePaise = totals.serviceFeePaise;
        target.buyerTotalPaise = totals.buyerTotalPaise;
        target.stage = 'READY_FOR_DISPATCH';
        target.events.push({
          id: `ev-${orderId}-${target.events.length + 1}`,
          orderId,
          actorId: user.id,
          actorRole: 'hub',
          actorName: input.inspectorName.trim(),
          command: 'MARK_READY_FOR_DISPATCH',
          previousStage: 'QUALITY_CHECKED',
          nextStage: 'READY_FOR_DISPATCH',
          reason: 'Accepted weight matches agreed weight; ready for dispatch',
          timestamp: now,
        });
      }

      target.version += 1;
      target.updatedAt = now;
    });

    return mockStore.getState().orders[orderId];
  },

  async markReadyForDispatch(orderId: string): Promise<Order> {
    const user = requireCurrentUser();
    const order = mockStore.getState().orders[orderId];
    if (!order) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.order_not_found',
        message: 'Order not found.',
        retryable: false,
      });
    }
    if (!canTransitionStage(order.stage, 'READY_FOR_DISPATCH')) {
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.invalid_transition',
        message: 'Order cannot transition to Ready for Dispatch from current stage.',
        retryable: false,
      });
    }
    const now = nowTimestamp();
    mockStore.update((draft) => {
      const target = draft.orders[orderId];
      target.stage = 'READY_FOR_DISPATCH';
      target.events.push({
        id: `ev-${orderId}-${target.events.length + 1}`,
        orderId,
        actorId: user.id,
        actorRole: 'hub',
        actorName: user.name,
        command: 'MARK_READY_FOR_DISPATCH',
        previousStage: 'QUALITY_CHECKED',
        nextStage: 'READY_FOR_DISPATCH',
        reason: 'Released for dispatch',
        timestamp: now,
      });
      target.version += 1;
      target.updatedAt = now;
    });
    return mockStore.getState().orders[orderId];
  },

  async dispatchOrders(input): Promise<Dispatch> {
    consumeSimulatedErrorIfArmed();
    const user = requireCurrentUser();
    if (user.role !== 'hub') {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.hub_only',
        message: 'Only hub operators can dispatch vehicles.',
        retryable: false,
      });
    }
    const state = mockStore.getState();
    const vehicle = state.vehicles.find((v) => v.id === input.vehicleId);
    if (!vehicle) {
      throw new AppServiceError({
        code: 'NOT_FOUND',
        messageKey: 'error.vehicle_not_found',
        message: 'Selected vehicle not found.',
        retryable: false,
      });
    }

    const selectedOrders = input.orderIds
      .map((id) => state.orders[id])
      .filter((o): o is Order => Boolean(o));

    const check = validateDispatchBatch(selectedOrders, vehicle.capacityG);
    if (!check.valid) {
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.dispatch_validation',
        message: check.error || 'Cannot dispatch selected orders.',
        retryable: false,
      });
    }

    const allocations = allocatePooledFreightPaise(
      selectedOrders.map((o) => ({ orderId: o.id, weightG: o.billableWeightG })),
      vehicle.sampleFreightPaise
    );

    const dispatchId = `DISP-${Date.now().toString().slice(-4)}`;
    const now = nowTimestamp();
    const dispatch: Dispatch = {
      id: dispatchId,
      hubId: state.hub.id,
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      capacityG: vehicle.capacityG,
      totalAllocatedG: check.totalWeightG,
      orderIds: selectedOrders.map((o) => o.id),
      allocations,
      driverNote: input.driverNote?.trim() || `${vehicle.name} dispatched from Phulwari Sharif Hub`,
      dispatchedAt: now,
      status: 'dispatched',
    };

    mockStore.update((draft) => {
      draft.dispatches[dispatchId] = dispatch;
      for (const order of selectedOrders) {
        const target = draft.orders[order.id];
        target.dispatchId = dispatchId;
        target.stage = 'OUT_FOR_DELIVERY';
        target.events.push({
          id: `ev-${order.id}-${target.events.length + 1}`,
          orderId: order.id,
          actorId: user.id,
          actorRole: 'hub',
          actorName: user.name,
          command: 'DISPATCH_ORDER',
          previousStage: 'READY_FOR_DISPATCH',
          nextStage: 'OUT_FOR_DELIVERY',
          reason: `Dispatched via ${vehicle.name} (${dispatchId})`,
          timestamp: now,
        });
        target.version += 1;
        target.updatedAt = now;
      }
    });

    return dispatch;
  },

  async markDelivered(orderId: string, input): Promise<Order> {
    const user = requireCurrentUser();
    if (user.role !== 'hub') {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.hub_only',
        message: 'Only hub operators can record delivery.',
        retryable: false,
      });
    }
    const order = mockStore.getState().orders[orderId];
    if (!order || order.stage !== 'OUT_FOR_DELIVERY') {
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.not_out_for_delivery',
        message: 'Order must be Out for Delivery before marking Delivered.',
        retryable: false,
      });
    }
    if (!input.recipientAck.trim()) {
      throw new AppServiceError({
        code: 'VALIDATION_ERROR',
        messageKey: 'error.ack_required',
        message: 'Enter recipient acknowledgement name.',
        fieldErrors: { recipientAck: 'Recipient name is required' },
        retryable: false,
      });
    }
    const now = nowTimestamp();
    mockStore.update((draft) => {
      const target = draft.orders[orderId];
      target.stage = 'DELIVERED';
      target.recipientAck = input.recipientAck.trim();
      target.deliveryReference = input.deliveryReference?.trim() || `POD-${orderId}`;
      target.deliveredAt = now;
      target.events.push({
        id: `ev-${orderId}-${target.events.length + 1}`,
        orderId,
        actorId: user.id,
        actorRole: 'hub',
        actorName: user.name,
        command: 'MARK_DELIVERED',
        previousStage: 'OUT_FOR_DELIVERY',
        nextStage: 'DELIVERED',
        reason: `Delivered & acknowledged by ${input.recipientAck.trim()}`,
        timestamp: now,
      });
      target.version += 1;
      target.updatedAt = now;
    });
    return mockStore.getState().orders[orderId];
  },

  async recordDemoSettlement(orderId: string): Promise<Order> {
    const user = requireCurrentUser();
    if (user.role !== 'hub') {
      throw new AppServiceError({
        code: 'FORBIDDEN',
        messageKey: 'error.hub_only',
        message: 'Only hub operators can record simulated demo settlement.',
        retryable: false,
      });
    }
    const order = mockStore.getState().orders[orderId];
    if (!order || order.stage !== 'DELIVERED') {
      throw new AppServiceError({
        code: 'CONFLICT',
        messageKey: 'error.not_delivered',
        message: 'Order must be Delivered before simulated settlement.',
        retryable: false,
      });
    }
    const now = nowTimestamp();
    mockStore.update((draft) => {
      const target = draft.orders[orderId];
      target.stage = 'PAYMENT_SETTLED';
      target.settlement = {
        amountPaise: target.produceValuePaise,
        mode: 'demo',
        actorName: user.name,
        settledAt: now,
      };
      target.events.push({
        id: `ev-${orderId}-${target.events.length + 1}`,
        orderId,
        actorId: user.id,
        actorRole: 'hub',
        actorName: user.name,
        command: 'RECORD_DEMO_SETTLEMENT',
        previousStage: 'DELIVERED',
        nextStage: 'PAYMENT_SETTLED',
        reason: 'Simulated demo settlement recorded (no real money transferred)',
        timestamp: now,
      });
      target.version += 1;
      target.updatedAt = now;
    });
    return mockStore.getState().orders[orderId];
  },

  async resolveExcessDisposition(orderId: string, note: string): Promise<Order> {
    mockStore.update((draft) => {
      const target = draft.orders[orderId];
      if (target?.amendment) {
        target.amendment.dispositionNote = note.trim();
        target.updatedAt = nowTimestamp();
      }
    });
    return mockStore.getState().orders[orderId];
  },
};

export const mockMediaService: MediaService = {
  async uploadProducePhoto(file: File): Promise<string> {
    consumeSimulatedErrorIfArmed();
    if (file.size > 5 * 1024 * 1024) {
      throw new AppServiceError({
        code: 'VALIDATION_ERROR',
        messageKey: 'error.file_too_large',
        message: 'Photo must be smaller than 5 MB.',
        retryable: false,
      });
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () =>
        reject(
          new AppServiceError({
            code: 'NETWORK_ERROR',
            messageKey: 'error.upload_failed',
            message: 'Could not read image file.',
            retryable: true,
          })
        );
      reader.readAsDataURL(file);
    });
  },
};

export const mockAiService: AiService = {
  async extractListingFromVoice(scenario, businessDate): Promise<ListingDraft> {
    await new Promise((r) => setTimeout(r, 700));
    if (scenario === 'error_unclear') {
      throw new AppServiceError({
        code: 'VALIDATION_ERROR',
        messageKey: 'error.voice_unclear',
        message: 'आपकी आवाज़ ठीक से समझ नहीं आई। दोबारा बोलें या जानकारी खुद भरें।',
        retryable: true,
      });
    }
    if (scenario === 'partial_tomato') {
      return {
        cropCode: 'tomato',
        cropName: 'Tomato',
        quantityKg: 150,
        pricePerKg: null,
        availableDate: businessDate,
        missingFields: ['pricePerKg'],
        warnings: ['Price per kg was not spoken. Please enter your asking rate.'],
        transcript: 'मेरे पास आज 150 किलो टमाटर तैयार है।',
      };
    }
    return {
      cropCode: 'onion',
      cropName: 'Onion',
      quantityKg: 500,
      pricePerKg: 23,
      availableDate: addDays(businessDate, 1),
      missingFields: [],
      warnings: [],
      transcript: 'मेरे पास 500 किलो प्याज है। 23 रुपये किलो में बेचना है। कल से उपलब्ध है।',
    };
  },

  async draftInspectionObservations(input): Promise<string> {
    await new Promise((r) => setTimeout(r, 600));
    return `Observed ${input.cropName.toLowerCase()} batch (${input.grade}): freshness appears ${input.freshness.toLowerCase()}, visible damage noted as ${input.damage.toLowerCase()}. Sorted out damaged/undersized bulbs at hub intake.`;
  },
};

export const mockDemoControlService: DemoControlService = {
  getBusinessDate(): string {
    return mockStore.getState().businessDate;
  },
  setBusinessDate(dateStr: string): void {
    mockStore.update((draft) => {
      draft.businessDate = dateStr;
    });
  },
  resetDemo(): void {
    mockStore.resetDemo();
  },
  getSimulateNextError(): boolean {
    return mockStore.getState().simulateNextError;
  },
  setSimulateNextError(val: boolean): void {
    mockStore.update((draft) => {
      draft.simulateNextError = val;
    });
  },
  getLanguage(): Language {
    return mockStore.getState().language;
  },
  setLanguage(lang: Language): void {
    mockStore.update((draft) => {
      draft.language = lang;
      if (draft.currentUserId && draft.users[draft.currentUserId]) {
        draft.users[draft.currentUserId].preferredLanguage = lang;
      }
    });
  },
};
