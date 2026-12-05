import type {
  CropCode,
  Deal,
  Dispatch,
  Hub,
  Language,
  Listing,
  ListingDraft,
  Order,
  Quote,
  Requirement,
  Role,
  User,
  VehicleOption,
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

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');
const TOKEN_KEY = 'farmgate.live.token';
const USER_KEY = 'farmgate.live.user';
const LANG_KEY = 'farmgate.live.lang';
const DATE_KEY = 'farmgate.live.businessDate';

type Listener = () => void;
const listeners = new Set<Listener>();
function emitChange() {
  listeners.forEach((fn) => fn());
}

export function subscribeLiveStore(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getLiveStateSnapshot(): {
  user: User | null;
  language: Language;
  businessDate: string;
} {
  let user: User | null = null;
  try {
    const raw = sessionStorage.getItem(USER_KEY) || localStorage.getItem(USER_KEY);
    user = raw ? (JSON.parse(raw) as User) : null;
  } catch {
    user = null;
  }
  const language = (localStorage.getItem(LANG_KEY) as Language) || user?.preferredLanguage || 'hi';
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const businessDate = localStorage.getItem(DATE_KEY) || today;
  return { user, language, businessDate };
}

function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
}

function setSession(token: string | null, user: User | null) {
  if (token && user) {
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  }
  emitChange();
}

export class ApiClientError extends Error {
  code: string;
  status: number;
  retryable: boolean;

  constructor(message: string, code: string, status: number, retryable = false) {
    super(message);
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

async function apiFetch<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH';
    body?: unknown;
    idempotencyKey?: string;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const method = options.method || 'GET';
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (method === 'POST') {
    headers['Idempotency-Key'] = options.idempotencyKey || crypto.randomUUID();
  }

  const controller = new AbortController();
  const timer = options.timeoutMs
    ? setTimeout(() => controller.abort(new Error('REQUEST_TIMEOUT')), options.timeoutMs)
    : null;

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    const json = await response.json().catch(() => null);
    if (!response.ok) {
      const errObj = json?.error || {};
      throw new ApiClientError(
        errObj.message || `Request failed (${response.status})`,
        errObj.code || 'API_ERROR',
        response.status,
        Boolean(errObj.retryable)
      );
    }
    return json?.data as T;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    if (err instanceof Error && (err.name === 'AbortError' || err.message === 'REQUEST_TIMEOUT')) {
      throw new ApiClientError('अनुरोध में समय सीमा समाप्त हो गई। कृपया दोबारा कोशिश करें।', 'TIMEOUT', 504, true);
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function mapCropToCode(crop: string | null): CropCode | null {
  if (!crop) return null;
  if (crop === 'प्याज' || crop === 'onion') return 'onion';
  if (crop === 'आलू' || crop === 'potato') return 'potato';
  if (crop === 'टमाटर' || crop === 'tomato') return 'tomato';
  if (crop === 'गोभी' || crop === 'cauliflower') return 'cauliflower';
  return 'other';
}

function toListingDraft(raw: {
  crop: string | null;
  quantity_kg: number | null;
  price_per_kg: number | null;
  available_from: string | null;
  missing_fields?: string[];
  transcript?: string;
}): ListingDraft {
  const missingFields = (raw.missing_fields || []).map((f) => {
    if (f === 'crop') return 'cropCode';
    if (f === 'quantity_kg') return 'quantityKg';
    if (f === 'price_per_kg') return 'pricePerKg';
    if (f === 'available_from') return 'availableDate';
    return f;
  });
  return {
    cropCode: mapCropToCode(raw.crop),
    cropName: raw.crop,
    quantityKg: raw.quantity_kg,
    pricePerKg: raw.price_per_kg,
    availableDate: raw.available_from,
    missingFields,
    warnings:
      missingFields.length > 0
        ? ['कुछ जानकारी स्पष्ट नहीं थी। कृपया खाली फ़ील्ड खुद भरें।']
        : [],
    transcript: raw.transcript,
  };
}

export const liveAuthService: AuthService = {
  async getCurrentUser() {
    if (!getToken()) return null;
    try {
      const user = await apiFetch<User>('/me');
      setSession(getToken(), user);
      return user;
    } catch {
      setSession(null, null);
      return null;
    }
  },

  async loginWithPhone() {
    throw new ApiClientError(
      'लाइव मोड में फोन OTP लॉगिन कॉन्फ़िगर होना आवश्यक है।',
      'UNSUPPORTED',
      501
    );
  },

  async loginDemoRole(role: Role) {
    const res = await apiFetch<{ token: string; user: User }>('/demo-login', {
      method: 'POST',
      body: { role },
    });
    setSession(res.token, res.user);
    return res.user;
  },

  async updateProfile(patch) {
    const user = await apiFetch<User>('/me', { method: 'PATCH', body: patch });
    setSession(getToken(), user);
    return user;
  },

  async logout() {
    setSession(null, null);
  },
};

export const liveListingService: ListingService = {
  async listListings(filter?: ListingFilter) {
    const query = filter?.cropCode && filter.cropCode !== 'all' ? `?cropCode=${encodeURIComponent(filter.cropCode)}` : '';
    const items = await apiFetch<Listing[]>(`/listings${query}`);
    return items.filter((item) => {
      if (filter?.farmerId && item.farmerId !== filter.farmerId) return false;
      if (!filter?.includeInactive && item.status !== 'active') return false;
      if (filter?.search) {
        const q = filter.search.toLowerCase();
        if (
          !item.cropName.toLowerCase().includes(q) &&
          !item.cropNameHi.toLowerCase().includes(q) &&
          !item.farmerName.toLowerCase().includes(q) &&
          !item.locality.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  },

  async getListing(id) {
    return apiFetch<Listing>(`/listings/${encodeURIComponent(id)}`);
  },

  async createListing(input: CreateListingInput) {
    const item = await apiFetch<Listing>('/listings', { method: 'POST', body: input });
    emitChange();
    return item;
  },

  async updateListing(id, patch, expectedVersion) {
    const item = await apiFetch<Listing>(`/listings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { ...patch, expectedVersion },
    });
    emitChange();
    return item;
  },
};

export const liveRequirementService: RequirementService = {
  async listRequirements(filter?: RequirementFilter) {
    const query = filter?.cropCode && filter.cropCode !== 'all' ? `?cropCode=${encodeURIComponent(filter.cropCode)}` : '';
    const items = await apiFetch<Requirement[]>(`/requirements${query}`);
    return items.filter((item) => {
      if (filter?.buyerId && item.buyerId !== filter.buyerId) return false;
      if (!filter?.includeClosed && item.status === 'closed') return false;
      return true;
    });
  },

  async getRequirement(id) {
    return apiFetch<Requirement>(`/requirements/${encodeURIComponent(id)}`);
  },

  async createRequirement(input: CreateRequirementInput) {
    const item = await apiFetch<Requirement>('/requirements', { method: 'POST', body: input });
    emitChange();
    return item;
  },

  async updateRequirement(id, patch, expectedVersion) {
    const item = await apiFetch<Requirement>(`/requirements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { ...patch, expectedVersion },
    });
    emitChange();
    return item;
  },
};

export const liveDealService: DealService = {
  async listDealsForCurrentUser() {
    return apiFetch<Deal[]>('/deals');
  },

  async getDeal(id) {
    return apiFetch<Deal>(`/deals/${encodeURIComponent(id)}`);
  },

  async createOrGetDeal(input) {
    const deal = await apiFetch<Deal>('/deals', { method: 'POST', body: input });
    emitChange();
    return deal;
  },

  async submitOffer(dealId, input, expectedVersion) {
    const deal = await apiFetch<Deal>(`/deals/${encodeURIComponent(dealId)}/offers`, {
      method: 'POST',
      body: { ...input, expectedVersion },
    });
    emitChange();
    return deal;
  },

  async acceptLatestOffer(dealId, expectedVersion) {
    const res = await apiFetch<{ deal: Deal; quote: Quote }>(`/deals/${encodeURIComponent(dealId)}/accept`, {
      method: 'POST',
      body: { expectedVersion },
    });
    emitChange();
    return res;
  },

  async withdrawDeal(dealId) {
    const deal = await apiFetch<Deal>(`/deals/${encodeURIComponent(dealId)}/withdraw`, { method: 'POST' });
    emitChange();
    return deal;
  },
};

export const liveOrderService: OrderService = {
  async getQuote(quoteId) {
    return apiFetch<Quote>(`/quotes/${encodeURIComponent(quoteId)}`);
  },

  async confirmQuote(quoteId) {
    const quote = await apiFetch<Quote>(`/quotes/${encodeURIComponent(quoteId)}`);
    const res = await apiFetch<{ quote: Quote; order?: Order }>(`/quotes/${encodeURIComponent(quoteId)}/confirm`, {
      method: 'POST',
      body: { version: quote.version },
    });
    emitChange();
    return res;
  },

  async listOrders() {
    return apiFetch<Order[]>('/orders');
  },

  async getOrder(orderId) {
    return apiFetch<Order>(`/orders/${encodeURIComponent(orderId)}`);
  },

  async updateFarmerTransportExpense(orderId, expenseRupees) {
    const order = await apiFetch<Order>(`/orders/${encodeURIComponent(orderId)}/transport-expense`, {
      method: 'PATCH',
      body: { expenseRupees },
    });
    emitChange();
    return order;
  },

  async confirmWeightAmendment(orderId) {
    const order = await apiFetch<Order>(`/orders/${encodeURIComponent(orderId)}/amendment-confirm`, {
      method: 'POST',
    });
    emitChange();
    return order;
  },

  async raiseException(orderId, status, reason) {
    const order = await apiFetch<Order>(`/orders/${encodeURIComponent(orderId)}/exception`, {
      method: 'POST',
      body: { status, reason },
    });
    emitChange();
    return order;
  },
};

export const liveHubService: HubService = {
  async getAssignedHub() {
    return apiFetch<Hub>('/hub');
  },

  async getVehicles() {
    return apiFetch<VehicleOption[]>('/vehicles');
  },

  async listHubOrders() {
    return apiFetch<Order[]>('/orders');
  },

  async listDispatches() {
    return apiFetch<Dispatch[]>('/dispatches');
  },

  async receiveAndApproveInspection(orderId, input: ReceiveAndInspectInput) {
    await apiFetch<Order>(`/orders/${encodeURIComponent(orderId)}/receive`, {
      method: 'POST',
      body: { receivedWeightKg: input.receivedWeightKg },
    });
    let inspected = await apiFetch<Order>(`/orders/${encodeURIComponent(orderId)}/inspections`, {
      method: 'POST',
      body: input,
    });
    if (!inspected.amendment || inspected.amendment.status === 'approved') {
      inspected = await apiFetch<Order>(`/orders/${encodeURIComponent(orderId)}/ready`, { method: 'POST' });
    }
    emitChange();
    return inspected;
  },

  async markReadyForDispatch(orderId) {
    const order = await apiFetch<Order>(`/orders/${encodeURIComponent(orderId)}/ready`, { method: 'POST' });
    emitChange();
    return order;
  },

  async dispatchOrders(input) {
    const dispatch = await apiFetch<Dispatch>('/dispatches', { method: 'POST', body: input });
    emitChange();
    return dispatch;
  },

  async markDelivered(orderId, input) {
    const order = await apiFetch<Order>(`/orders/${encodeURIComponent(orderId)}/delivered`, {
      method: 'POST',
      body: input,
    });
    emitChange();
    return order;
  },

  async recordDemoSettlement(orderId) {
    const order = await apiFetch<Order>(`/orders/${encodeURIComponent(orderId)}/demo-settlement`, {
      method: 'POST',
    });
    emitChange();
    return order;
  },

  async resolveExcessDisposition(orderId) {
    return apiFetch<Order>(`/orders/${encodeURIComponent(orderId)}`);
  },
};

export const liveMediaService: MediaService = {
  async uploadProducePhoto() {
    throw new ApiClientError('मीडिया अपलोड अभी उपलब्ध नहीं है।', 'UNSUPPORTED', 501);
  },
};

export const liveAiService: AiService = {
  async extractListingFromVoice(scenario, businessDate) {
    const samples: Record<string, string> = {
      success_onion: 'मेरे पास 500 किलो प्याज है। 23 रुपये किलो में बेचना है। कल से उपलब्ध है।',
      partial_tomato: 'आज 150 किलो टमाटर तैयार है।',
      error_unclear: '',
    };
    const transcript = samples[scenario];
    if (!transcript) {
      throw new ApiClientError(
        'आपकी आवाज़ ठीक से समझ नहीं आई। दोबारा बोलें या जानकारी खुद भरें।',
        'AI_INVALID_OUTPUT',
        422
      );
    }
    const res = await apiFetch<{
      crop: string | null;
      quantity_kg: number | null;
      price_per_kg: number | null;
      available_from: string | null;
      missing_fields: string[];
      transcript: string;
    }>('/ai/listing-draft', {
      method: 'POST',
      body: { transcript, today: businessDate },
      timeoutMs: 15_000,
    });
    return toListingDraft(res);
  },

  async transcribeAndExtractListing(audioBlob: Blob, businessDate: string) {
    const buffer = await audioBlob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const audioBase64 = btoa(binary);
    const res = await apiFetch<{
      crop: string | null;
      quantity_kg: number | null;
      price_per_kg: number | null;
      available_from: string | null;
      missing_fields: string[];
      transcript: string;
    }>('/ai/transcribe', {
      method: 'POST',
      body: {
        audioBase64,
        mimeType: audioBlob.type || 'audio/webm',
        today: businessDate,
      },
      timeoutMs: 25_000,
    });
    return toListingDraft(res);
  },

  async draftInspectionObservations(input) {
    return `${input.cropName}: ${input.freshness}, ${input.damage}, ${input.grade}.`;
  },
};

export const liveDemoControlService: DemoControlService = {
  getBusinessDate: () => getLiveStateSnapshot().businessDate,
  setBusinessDate: (dateStr) => {
    localStorage.setItem(DATE_KEY, dateStr);
    emitChange();
  },
  resetDemo: () => {
    emitChange();
  },
  getSimulateNextError: () => false,
  setSimulateNextError: () => {},
  getLanguage: () => getLiveStateSnapshot().language,
  setLanguage: (lang) => {
    localStorage.setItem(LANG_KEY, lang);
    emitChange();
  },
};
