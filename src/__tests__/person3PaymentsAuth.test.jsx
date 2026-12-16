import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Payments from '../pages/Payments/Payments';

describe('Person 3: Payments calculations and bill form workflow', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      'lifepilot_current_user',
      JSON.stringify({
        id: 'usr-person3',
        name: 'Person Three',
        email: 'person3@example.in'
      })
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  test('Payments calculates pending bills total and normalized monthly subscription spend', async () => {
    global.fetch = jest.fn(async (url) => {
      if (String(url).includes('/bills')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              id: 1,
              name: 'Electricity',
              category: 'Utilities',
              amount: 1500,
              dueDate: '2026-05-01',
              status: 'Pending',
              userId: 'usr-person3'
            },
            {
              id: 2,
              name: 'Paid Internet',
              category: 'Utilities',
              amount: 900,
              dueDate: '2026-05-01',
              status: 'Paid',
              userId: 'usr-person3'
            }
          ]
        };
      }

      if (String(url).includes('/subscriptions')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              id: 10,
              name: 'Music Plus',
              category: 'Music',
              price: 500,
              billingCycle: 'Monthly',
              nextRenewal: '2026-05-10',
              status: 'Active',
              userId: 'usr-person3'
            },
            {
              id: 11,
              name: 'Cloud Pro',
              category: 'Software',
              price: 2400,
              billingCycle: 'Yearly',
              nextRenewal: '2026-08-10',
              status: 'Active',
              userId: 'usr-person3'
            },
            {
              id: 12,
              name: 'Old Gym',
              category: 'Fitness',
              price: 999,
              billingCycle: 'Monthly',
              nextRenewal: '2026-05-12',
              status: 'Cancelled',
              userId: 'usr-person3'
            }
          ]
        };
      }

      return { ok: true, status: 200, json: async () => [] };
    });

    render(
      <MemoryRouter initialEntries={['/payments']}>
        <Payments />
      </MemoryRouter>
    );

    expect((await screen.findAllByText('₹700')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('1 (₹1,500)')).toBeInTheDocument();
  });

  test('Bill creation validates required fields and persists a new bill', async () => {
    const user = userEvent.setup();

    global.fetch = jest.fn(async (url, options = {}) => {
      if (options.method === 'POST' && String(url).includes('/bills')) {
        const body = JSON.parse(options.body);
        return {
          ok: true,
          status: 201,
          json: async () => body
        };
      }

      return { ok: true, status: 200, json: async () => [] };
    });

    render(
      <MemoryRouter initialEntries={['/payments']}>
        <Payments />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /\+ add bill/i }));
    await user.click(screen.getByRole('button', { name: /save bill/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/bill name cannot be empty/i);

    await user.type(screen.getByLabelText(/bill name \*/i), 'Water Bill');
    await user.type(screen.getByLabelText(/amount/i), '650');
    await user.type(screen.getByLabelText(/due date \*/i), '2026-05-20');
    await user.click(screen.getByRole('button', { name: /save bill/i }));

    await waitFor(() => {
      expect(screen.getByText('Water Bill')).toBeInTheDocument();
    });
  });
});
