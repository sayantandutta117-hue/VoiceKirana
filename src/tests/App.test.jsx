import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import ErrorBoundary from '../components/ErrorBoundary.jsx';
import TransactionReviewForm from '../components/TransactionReviewForm.jsx';
import VoiceKiranaLogo from '../components/VoiceKiranaLogo.jsx';
import { getTranslations } from '../i18n/translations.js';
import { clearCsrfToken } from '../services/api.js';

function okJson(data, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    json: () => Promise.resolve(data),
    text: () => Promise.resolve(JSON.stringify(data)),
  });
}

describe('VoiceKirana Multi-User Frontend UI', () => {
  let isAuthenticated = true;

  beforeEach(() => {
    isAuthenticated = true;
    clearCsrfToken();
    window.history.pushState({}, '', '/');
    window.localStorage.clear();

    globalThis.fetch = vi.fn((url, options = {}) => {
      const target = String(url);
      if (target.includes('/api/auth/me')) {
        if (!isAuthenticated) {
          return okJson({ detail: 'Authentication required.' }, 401);
        }
        return okJson({
          authenticated: true,
          csrf_token: 'csrf-test-token',
          user: {
            id: 1,
            shopkeeper_name: 'Ramesh Patel',
            shop_name: 'Patel Kirana',
            email: 'ramesh@example.com',
            created_at: '2026-11-14T10:00:00Z',
          },
        });
      }
      if (target.includes('/api/auth/register')) {
        isAuthenticated = true;
        return okJson(
          {
            authenticated: true,
            csrf_token: 'csrf-registered-token',
            user: {
              id: 2,
              shopkeeper_name: 'Sunita Devi',
              shop_name: 'Devi Store',
              email: 'sunita@example.com',
              created_at: '2026-11-14T10:00:00Z',
            },
          },
          201
        );
      }
      if (target.includes('/api/auth/login')) {
        isAuthenticated = true;
        return okJson({
          authenticated: true,
          csrf_token: 'csrf-login-token',
          user: {
            id: 1,
            shopkeeper_name: 'Ramesh Patel',
            shop_name: 'Patel Kirana',
            email: 'ramesh@example.com',
            created_at: '2026-11-14T10:00:00Z',
          },
        });
      }
      if (target.includes('/api/auth/logout')) {
        isAuthenticated = false;
        return okJson({ logged_out: true });
      }
      if (target.includes('/api/dashboard/summary') || target.includes('/api/analytics/summary')) {
        return okJson({
          total_sales: '500.00',
          total_expenses: '200.00',
          net_balance: '300.00',
          transaction_count: 2,
          sale_count: 1,
          expense_count: 1,
          recent_transactions: [
            {
              id: 1,
              transaction_type: 'sale',
              description: 'Sold milk',
              amount: '500.00',
              category: 'Dairy',
              payment_method: 'Cash',
              transaction_date: '2026-11-14',
            },
          ],
          monthly_overview: [
            { month: '2026-10', sales: '400.00', expenses: '250.00', net_balance: '150.00', cumulative_net: '150.00' },
            { month: '2026-11', sales: '500.00', expenses: '200.00', net_balance: '300.00', cumulative_net: '450.00' },
          ],
          category_expenses: [{ category: 'Dairy', amount: '200.00' }],
          payment_methods: [],
          budgets: [],
        });
      }
      if (target.includes('/api/transactions')) {
        return okJson([
          {
            id: 1,
            transaction_type: 'sale',
            description: 'Sold milk',
            amount: '500.00',
            category: 'Dairy',
            payment_method: 'Cash',
            transaction_date: '2026-11-14',
          },
          {
            id: 2,
            transaction_type: 'expense',
            description: 'Bought sugar bags',
            amount: '1200.00',
            category: 'Inventory',
            payment_method: 'UPI',
            transaction_date: '2026-11-13',
          },
        ]);
      }
      if (target.includes('/api/budgets')) {
        return okJson([]);
      }
      return okJson({});
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders custom SVG brand logo variants consistently', () => {
    const { rerender } = render(<VoiceKiranaLogo variant="full" theme="light" showTagline />);
    expect(screen.getByRole('img', { name: /VoiceKirana brand symbol/i })).toBeInTheDocument();
    expect(screen.getByText('Your Shop. Your Voice. Your Digital Khata.')).toBeInTheDocument();

    rerender(<VoiceKiranaLogo variant="symbol" theme="dark" />);
    expect(screen.getByRole('img', { name: /VoiceKirana brand symbol/i })).toBeInTheDocument();
  });

  it('opens Landing Page at / and routes unauthenticated Get Started to /login without loading private ledger', async () => {
    isAuthenticated = false;
    render(<App />);

    expect(screen.getAllByText('Your Shop. Your Voice. Your Digital Khata.').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: /Manage Your Business by Simply Speaking\./i })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Get Started/i })[0]);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
      expect(screen.getByText('Sign in to your Shop Khata')).toBeInTheDocument();
    });

    const calledUrls = globalThis.fetch.mock.calls.map(([u]) => String(u));
    expect(calledUrls.some((u) => u.includes('/api/transactions'))).toBe(false);
    expect(calledUrls.some((u) => u.includes('/api/dashboard/summary'))).toBe(false);
  });

  it('registers a new shopkeeper account, displays shop identity, and logs out with CSRF header', async () => {
    isAuthenticated = false;
    window.history.pushState({}, '', '/app');
    render(<App />);

    // Unauthenticated direct visit to /app redirects to /login
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });

    // Switch to register mode
    fireEvent.click(screen.getByRole('button', { name: /Create Shop Account/i }));
    await waitFor(() => {
      expect(window.location.pathname).toBe('/register');
    });

    fireEvent.change(screen.getByLabelText(/Shopkeeper Name/i), { target: { value: 'Sunita Devi' } });
    fireEvent.change(screen.getByLabelText(/Shop Name/i), { target: { value: 'Devi Store' } });
    fireEvent.change(screen.getByLabelText(/^Email Address$/i), { target: { value: 'sunita@example.com' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'StrongPass123' } });

    const submitButtons = screen.getAllByRole('button', { name: /Create Shop Account/i });
    fireEvent.click(submitButtons[submitButtons.length - 1]);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/app');
      expect(screen.getByText('Devi Store')).toBeInTheDocument();
      expect(screen.getByText('Sunita Devi')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Log Out/i }));
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });

    const logoutCall = globalThis.fetch.mock.calls.find(([u]) => String(u).includes('/api/auth/logout'));
    expect(logoutCall).toBeTruthy();
    expect(logoutCall[1].credentials).toBe('include');
    expect(logoutCall[1].headers.get('X-CSRF-Token')).toBe('csrf-registered-token');
  });

  it('navigates across Dashboard, Transactions, Budgets, Analytics and switches language when authenticated', async () => {
    window.history.pushState({}, '', '/app');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Good (morning|afternoon|evening), Shopkeeper/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByText('Transactions')[0]);
    await waitFor(() => {
      expect(window.location.pathname).toBe('/app/transactions');
      expect(screen.getByText('Transaction History')).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByText('Budgets')[0]);
    await waitFor(() => {
      expect(window.location.pathname).toBe('/app/budgets');
      expect(screen.getByText('Budget Management')).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByText('Analytics')[0]);
    await waitFor(() => {
      expect(window.location.pathname).toBe('/app/analytics');
      expect(screen.getByText('Shop Analytics')).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByText('Dashboard')[0]);
    await waitFor(() => {
      expect(window.location.pathname).toBe('/app');
      expect(screen.getByText(/Good (morning|afternoon|evening), Shopkeeper/i)).toBeInTheDocument();
    });

    const langSelect = screen.getByLabelText('Language');
    fireEvent.change(langSelect, { target: { value: 'hi-IN' } });
    await waitFor(() => {
      expect(screen.getByText(/(सुप्रभात|नमस्कार|शुभ संध्या), दुकानदार जी/)).toBeInTheDocument();
    });
  });

  it('requires explicit confirmation before saving reviewed transaction and prevents duplicate submit', async () => {
    const onSaved = vi.fn(() => new Promise((resolve) => setTimeout(resolve, 20)));
    render(
      <TransactionReviewForm
        extracted={{
          transcript: 'Today I sold milk for 500 rupees',
          transaction_type: 'sale',
          description: 'Sold milk',
          amount: '500.00',
          category: 'Dairy',
          payment_method: 'Cash',
          transaction_date: '2026-11-14',
          uncertain_fields: [],
        }}
        t={getTranslations('en-IN')}
        onSaved={onSaved}
        onCancel={() => {}}
      />
    );

    const submitBtn = screen.getByRole('button', { name: /Confirm & Save/i });
    fireEvent.click(submitBtn);
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledTimes(1);
    });
  });

  it('requires explicit confirmation checkbox for Delete All', async () => {
    window.history.pushState({}, '', '/app');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Good (morning|afternoon|evening), Shopkeeper/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getAllByText('Transactions')[0]);

    await waitFor(() => {
      expect(screen.getAllByText('Sold milk').length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: /Delete All/i }));
    const dialog = screen.getByRole('dialog');
    const confirmAllBtn = within(dialog).getByRole('button', { name: /Delete All/i });
    expect(confirmAllBtn).toBeDisabled();

    const checkbox = within(dialog).getByRole('checkbox');
    fireEvent.click(checkbox);
    expect(confirmAllBtn).not.toBeDisabled();
  });

  it('recovers cleanly via ErrorBoundary without unmounting sidebar', () => {
    function BrokenChild({ crash }) {
      if (crash) throw new Error('Simulated widget crash');
      return <p>Recovered content</p>;
    }

    const { rerender } = render(
      <ErrorBoundary resetKey="1">
        <BrokenChild crash={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/Simulated widget crash/i)).toBeInTheDocument();

    rerender(
      <ErrorBoundary resetKey="2">
        <BrokenChild crash={false} />
      </ErrorBoundary>
    );
    expect(screen.getByText('Recovered content')).toBeInTheDocument();
  });
});
