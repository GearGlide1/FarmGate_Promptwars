import { beforeEach, describe, expect, it } from 'vitest';
import { computeFarmerEstimatedNetPaise } from '../domain/money';
import { services } from '../services';

describe('Canonical 3-role demonstration & edge cases', () => {
  beforeEach(() => {
    services.demo.resetDemo();
  });

  it('executes the complete 10-step Rajesh ↔ Green Valley ↔ Hub demonstration', async () => {
    // 1. Rajesh logs in and lists 500 kg onion at ₹23/kg
    await services.auth.loginDemoRole('farmer');
    const listing = await services.listings.createListing({
      cropCode: 'onion',
      cropName: 'Onion',
      weightKg: 500,
      rateRupeesPerKg: 23,
      availableDate: '2026-12-06',
    });
    expect(listing.offeredWeightG).toBe(500_000);
    expect(listing.ratePaisePerKg).toBe(2300);

    // 2. Green Valley Society posts a requirement at ₹22/kg
    await services.auth.loginDemoRole('buyer');
    const req = await services.requirements.createRequirement({
      cropCode: 'onion',
      cropName: 'Onion',
      weightKg: 500,
      targetRateRupeesPerKg: 22,
      deliveryDate: '2026-12-06',
      deliveryAddress: 'Green Valley Society, Boring Road, Patna',
      qualityNotes: 'Grade A dry onion',
    });
    expect(req.targetRatePaisePerKg).toBe(2200);

    // 3. Negotiate and agree at ₹23/kg
    const deal = await services.deals.createOrGetDeal({ listingId: listing.id });
    await services.auth.loginDemoRole('farmer');
    const updatedDeal = await services.deals.submitOffer(
      deal.id,
      { rateRupeesPerKg: 23, weightKg: 500, note: 'Agreed at ₹23/kg' },
      deal.currentOfferVersion
    );
    const { quote } = await services.deals.acceptLatestOffer(
      updatedDeal.id,
      updatedDeal.currentOfferVersion
    );

    // 4 & 5. Both confirm same quote -> FG-001 with exact canonical totals
    const firstConfirm = await services.orders.confirmQuote(quote.id);
    expect(firstConfirm.order).toBeUndefined(); // One-party confirmation only does not commit!

    await services.auth.loginDemoRole('buyer');
    const secondConfirm = await services.orders.confirmQuote(quote.id);
    const order = secondConfirm.order!;
    expect(order.id).toBe('FG-001');
    expect(order.produceValuePaise).toBe(1_150_000); // ₹11,500
    expect(order.serviceFeePaise).toBe(57_500); // ₹575
    expect(order.deliveryFeePaise).toBe(120_000); // ₹1,200
    expect(order.buyerTotalPaise).toBe(1_327_500); // ₹13,275
    expect(order.events.map((e) => e.nextStage)).toEqual(['CONFIRMED', 'AWAITING_HUB']);

    // 6 & 7. Hub receives 510 kg, rejects 10 kg, accepts 500 kg, human approves
    await services.auth.loginDemoRole('hub');
    const inspected = await services.hub.receiveAndApproveInspection(order.id, {
      receivedWeightKg: 510,
      rejectedWeightKg: 10,
      freshness: 'Fresh',
      damage: 'Minor bruising',
      grade: 'Grade A',
      observations: '10 kg sprouted bulbs sorted out.',
      photoUrls: [],
      aiDraftUsed: false,
      inspectorName: 'Amit Verma',
    });
    expect(inspected.inspection?.acceptedWeightG).toBe(500_000);
    expect(inspected.stage).toBe('READY_FOR_DISPATCH');

    // 8. Hub dispatches and records delivery
    await services.hub.dispatchOrders({
      orderIds: [order.id],
      vehicleId: 'veh-three-wheeler',
    });
    const delivered = await services.hub.markDelivered(order.id, {
      recipientAck: 'Green Valley Society Manager',
    });
    expect(delivered.stage).toBe('DELIVERED');

    // 9. Settlement is explicitly simulated
    const settled = await services.hub.recordDemoSettlement(order.id);
    expect(settled.stage).toBe('PAYMENT_SETTLED');
    expect(settled.settlement?.mode).toBe('demo');

    // 10. Farmer enters ₹800 transport expense and sees ₹10,700 estimated net proceeds
    await services.auth.loginDemoRole('farmer');
    const finalOrder = await services.orders.updateFarmerTransportExpense(order.id, 800);
    expect(finalOrder.farmerTransportExpensePaise).toBe(80_000);
    expect(
      computeFarmerEstimatedNetPaise(
        finalOrder.produceValuePaise,
        finalOrder.farmerTransportExpensePaise
      )
    ).toBe(1_070_000); // ₹10,700
  });

  it('holds dispatch on accepted-weight shortfall until both parties confirm amendment', async () => {
    await services.auth.loginDemoRole('farmer');
    const { quote } = await services.deals.acceptLatestOffer('deal-fg-001', 1);
    await services.orders.confirmQuote(quote.id);
    await services.auth.loginDemoRole('buyer');
    const { order } = await services.orders.confirmQuote(quote.id);

    await services.auth.loginDemoRole('hub');
    const inspected = await services.hub.receiveAndApproveInspection(order!.id, {
      receivedWeightKg: 460,
      rejectedWeightKg: 10,
      freshness: 'Moderate',
      damage: 'Minor bruising',
      grade: 'Grade B',
      observations: 'Shortfall of 50 kg.',
      photoUrls: [],
      aiDraftUsed: false,
      inspectorName: 'Amit Verma',
    });
    expect(inspected.stage).toBe('QUALITY_CHECKED');
    expect(inspected.amendment?.type).toBe('SHORTFALL');

    // Attempting to dispatch before amendment confirmation fails
    await expect(
      services.hub.dispatchOrders({ orderIds: [order!.id], vehicleId: 'veh-three-wheeler' })
    ).rejects.toThrow();

    // Both parties confirm amendment -> transitions to READY_FOR_DISPATCH
    await services.auth.loginDemoRole('farmer');
    await services.orders.confirmWeightAmendment(order!.id);
    await services.auth.loginDemoRole('buyer');
    const amended = await services.orders.confirmWeightAmendment(order!.id);
    expect(amended.stage).toBe('READY_FOR_DISPATCH');
    expect(amended.billableWeightG).toBe(450_000);
  });

  it('recovers cleanly from a simulated transient network error', async () => {
    await services.auth.loginDemoRole('farmer');
    services.demo.setSimulateNextError(true);

    await expect(
      services.listings.createListing({
        cropCode: 'potato',
        cropName: 'Potato',
        weightKg: 100,
        rateRupeesPerKg: 20,
        availableDate: '2026-12-06',
      })
    ).rejects.toThrow();

    // Retry succeeds immediately
    const retryResult = await services.listings.createListing({
      cropCode: 'potato',
      cropName: 'Potato',
      weightKg: 100,
      rateRupeesPerKg: 20,
      availableDate: '2026-12-06',
    });
    expect(retryResult.cropCode).toBe('potato');
  });
});
