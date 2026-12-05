import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { AccessibleDialog } from '../components/AccessibleDialog';
import { TransactionFeedbackDialog } from '../components/TransactionFeedbackDialog';
import { services } from '../services';

describe('FarmGate UI rendered flows', () => {
  beforeEach(() => {
    services.demo.resetDemo();
    window.history.pushState({}, '', '/login');
  });

  it('renders login page with role tiles and demo account picker', () => {
    render(<App />);
    expect(screen.getByText(/FarmGate में आपका स्वागत है/i)).toBeInTheDocument();
    expect(screen.getByText(/मैं किसान हूँ/i)).toBeInTheDocument();
    expect(screen.getByText(/मैं खरीदार हूँ/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /डेमो अकाउंट से शुरू करें/i })).toBeInTheDocument();
  });

  it('logs in as Farmer via demo modal and renders Farmer Dashboard', async () => {
    render(<App />);
    const demoBtn = screen.getByRole('button', { name: /डेमो अकाउंट से शुरू करें/i });
    fireEvent.click(demoBtn);

    const rajeshBtn = await screen.findByText(/Rajesh Kumar \(Farmer/i);
    fireEvent.click(rajeshBtn);

    await waitFor(() => {
      expect(screen.getByText(/आज क्या बेचना है\?/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/खरीदारों की मांग/i)).toBeInTheDocument();
  });

  it('renders Order Confirmation with exact canonical totals', async () => {
    await services.auth.loginDemoRole('farmer');
    const updated = await services.deals.submitOffer(
      'deal-fg-001',
      { rateRupeesPerKg: 23, weightKg: 500 },
      1
    );
    const { quote } = await services.deals.acceptLatestOffer(
      updated.id,
      updated.currentOfferVersion
    );
    await services.auth.loginDemoRole('buyer');
    window.history.pushState({}, '', `/orders/${quote.id}/confirm`);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/₹13,275/)).toBeInTheDocument();
    });
    expect(screen.getByText(/₹11,500/)).toBeInTheDocument();
    expect(screen.getByText(/₹575/)).toBeInTheDocument();
    expect(screen.getByText(/₹1,200/)).toBeInTheDocument();
    expect(screen.getByText(/₹26\.55/)).toBeInTheDocument();
  });

  it('keeps focus in the page after an accessible dialog closes', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    const { rerender } = render(
      <AccessibleDialog open onClose={() => undefined} title="Test dialog">
        <p>Dialog content</p>
      </AccessibleDialog>
    );
    expect(screen.getByRole('dialog', { name: 'Test dialog' })).toBeInTheDocument();

    rerender(
      <AccessibleDialog open={false} onClose={() => undefined} title="Test dialog">
        <p>Dialog content</p>
      </AccessibleDialog>
    );
    expect(trigger).toHaveFocus();
    trigger.remove();
  });

  it('confirms an accepted offer before moving to the two-party quote confirmation', async () => {
    await services.auth.loginDemoRole('farmer');
    services.demo.setLanguage('en');
    window.history.pushState({}, '', '/deal/deal-fg-001');
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: /Accept Offer/i }));
    const feedback = await screen.findByRole('dialog', { name: 'Offer accepted' });
    expect(feedback).toHaveTextContent('The order is not final until both the farmer and buyer confirm this quote.');

    fireEvent.click(screen.getByRole('button', { name: 'Review quote' }));
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Order Confirmation & Transparent Pricing' })
      ).toBeInTheDocument();
    });
  });

  it('shows transaction details and invokes the modal primary action', () => {
    const onClose = vi.fn();
    const onPrimary = vi.fn();
    render(
      <TransactionFeedbackDialog
        feedback={{
          status: 'success',
          title: 'Produce listed',
          message: 'Buyers can now see the listing.',
          details: [{ label: 'Quantity', value: '500 kg' }],
          primaryLabel: 'View listing',
          onPrimary,
        }}
        language="en"
        onClose={onClose}
      />
    );

    const dialog = screen.getByRole('dialog', { name: 'Produce listed' });
    expect(dialog).toHaveTextContent('500 kg');
    fireEvent.click(screen.getByRole('button', { name: 'View listing' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onPrimary).toHaveBeenCalledOnce();
  });
});
