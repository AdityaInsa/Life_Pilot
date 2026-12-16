jest.mock('../utils/pdfExtractor', () => ({
  extractTextFromPdf: jest.fn(),
  extractPdfText: jest.fn(),
  extractTextFromDocument: jest.fn()
}));

import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import store from '../redux/store';
import Vehicles from '../pages/Vehicles/Vehicles';
import DocumentsWarranties from '../pages/DocumentsWarranties/DocumentsWarranties';

describe('Person 2: Vehicles and DocumentsWarranties', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      'lifepilot_current_user',
      JSON.stringify({
        id: 'usr-person2',
        name: 'Person Two',
        email: 'person2@example.in'
      })
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  test('Vehicles form validates required fields and submits a new vehicle', async () => {
    const user = userEvent.setup();

    global.fetch = jest.fn(async (url, options = {}) => {
      if (options.method === 'POST' && String(url).includes('/vehicles')) {
        const body = JSON.parse(options.body);
        return {
          ok: true,
          status: 201,
          json: async () => body
        };
      }

      return {
        ok: true,
        status: 200,
        json: async () => []
      };
    });

    render(
      <MemoryRouter initialEntries={['/vehicles']}>
        <Vehicles />
      </MemoryRouter>
    );

    const addBtn = await screen.findByRole('button', { name: /\+ add vehicle/i });
    await user.click(addBtn);

    await user.click(screen.getByRole('button', { name: /^add vehicle$/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      /vehicle name and vehicle number are required/i
    );

    await user.type(screen.getByLabelText(/vehicle name/i), 'Hyundai Creta');
    await user.type(screen.getByLabelText(/vehicle number/i), 'MH12 XY 9988');
    await user.click(screen.getByRole('button', { name: /^add vehicle$/i }));

    await waitFor(() => {
      expect(screen.getByText('Hyundai Creta')).toBeInTheDocument();
    });
  });

  test('DocumentsWarranties creates a warranty via JSON Server and updates the warranty list', async () => {
    const user = userEvent.setup();

    global.fetch = jest.fn(async (url, options = {}) => {
      if (options.method === 'POST' && String(url).includes('/warranties')) {
        const body = JSON.parse(options.body);
        return {
          ok: true,
          status: 201,
          json: async () => body
        };
      }

      return {
        ok: true,
        status: 200,
        json: async () => []
      };
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/documents-warranties']}>
          <DocumentsWarranties />
        </MemoryRouter>
      </Provider>
    );

    const addWarrantyBtn = await screen.findByRole('button', { name: /\+ add warranty/i });
    await user.click(addWarrantyBtn);

    await user.type(screen.getByLabelText(/product name/i), 'Sony Bravia TV');
    await user.type(screen.getByLabelText(/purchase date/i), '2026-01-10');
    await user.type(screen.getByLabelText(/warranty expiry/i), '2028-01-10');

    await user.click(screen.getByRole('button', { name: /^add warranty$/i }));

    await waitFor(() => {
      expect(screen.getAllByText('Sony Bravia TV').length).toBeGreaterThanOrEqual(1);
    });
  });
});
