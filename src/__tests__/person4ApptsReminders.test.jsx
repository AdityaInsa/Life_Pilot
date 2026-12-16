jest.mock('../utils/pdfExtractor', () => ({
  extractTextFromPdf: jest.fn(),
  extractPdfText: jest.fn(),
  extractTextFromDocument: jest.fn()
}));

import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import store from '../redux/store';
import ReminderForm from '../components/reminders/ReminderForm';
import Appointments from '../pages/Appointments/Appointments';

describe('Person 4: Appointments and Reminders workflows', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      'lifepilot_current_user',
      JSON.stringify({
        id: 'usr-person4',
        name: 'Person Four',
        email: 'person4@example.in'
      })
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  test('ReminderForm validates required fields and submits a valid reminder', async () => {
    const user = userEvent.setup();
    const mockOnAddReminder = jest.fn().mockResolvedValue({});

    render(<ReminderForm onAddReminder={mockOnAddReminder} />);

    fireEvent.submit(screen.getByRole('button', { name: /add reminder/i }).closest('form'));

    expect(screen.getByRole('alert')).toHaveTextContent(
      /reminder title and due date are required/i
    );
    expect(mockOnAddReminder).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/reminder title \*/i), 'Dental Checkup');
    await user.type(screen.getByLabelText(/due date \*/i), '2026-06-15');
    fireEvent.submit(screen.getByRole('button', { name: /add reminder/i }).closest('form'));

    await waitFor(() => {
      expect(mockOnAddReminder).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText(/reminder title \*/i)).toHaveValue('');
    });
    expect(mockOnAddReminder).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Dental Checkup',
        date: '2026-06-15',
        completed: false
      })
    );
  });

  test('Appointments creates an appointment and synchronizes a linked reminder', async () => {
    const user = userEvent.setup();
    const postCalls = [];

    global.fetch = jest.fn(async (url, options = {}) => {
      if (options.method === 'POST') {
        const body = JSON.parse(options.body);
        postCalls.push({ url: String(url), body });
        return {
          ok: true,
          status: 201,
          json: async () => body
        };
      }

      return { ok: true, status: 200, json: async () => [] };
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/appointments']}>
          <Appointments />
        </MemoryRouter>
      </Provider>
    );

    await user.click(await screen.findByRole('button', { name: /\+ add appointment/i }));

    await user.type(
      screen.getByPlaceholderText(/doctor consultation/i),
      'Annual Health Checkup'
    );
    await user.click(screen.getByRole('button', { name: /^add appointment$/i }));

    await waitFor(() => {
      expect(screen.getAllByText('Annual Health Checkup').length).toBeGreaterThanOrEqual(1);
    });

    expect(postCalls.some((c) => c.url.includes('/appointments'))).toBe(true);
    expect(postCalls.some((c) => c.url.includes('/reminders'))).toBe(true);
  });
});
