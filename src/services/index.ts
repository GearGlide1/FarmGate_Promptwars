import {
  mockAiService,
  mockAuthService,
  mockDealService,
  mockDemoControlService,
  mockHubService,
  mockListingService,
  mockMediaService,
  mockOrderService,
  mockRequirementService,
} from './mock/mockServices';
import {
  liveAiService,
  liveAuthService,
  liveDealService,
  liveDemoControlService,
  liveHubService,
  liveListingService,
  liveMediaService,
  liveOrderService,
  liveRequirementService,
} from './live/liveServices';

export const isLiveMode = import.meta.env.VITE_DATA_MODE === 'live';

export const services = isLiveMode
  ? {
      auth: liveAuthService,
      listings: liveListingService,
      requirements: liveRequirementService,
      deals: liveDealService,
      orders: liveOrderService,
      hub: liveHubService,
      media: liveMediaService,
      ai: liveAiService,
      demo: liveDemoControlService,
    }
  : {
      auth: mockAuthService,
      listings: mockListingService,
      requirements: mockRequirementService,
      deals: mockDealService,
      orders: mockOrderService,
      hub: mockHubService,
      media: mockMediaService,
      ai: mockAiService,
      demo: mockDemoControlService,
    };

export * from './contracts';
