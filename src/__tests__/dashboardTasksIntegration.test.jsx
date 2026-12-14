import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import tasksReducer from '../redux/tasksSlice';
import { getUserRecords } from '../services/api';
import Dashboard from '../pages/Dashboard/Dashboard';
import Tasks from '../pages/Tasks/Tasks';

describe('Dashboard and Tasks Redux synchronization and JSON Server fetching', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      'lifepilot_current_user',
      JSON.stringify({
        id: 'usr-test',
        name: 'Test User',
        email: 'test@example.in'
      })
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  test('Dashboard and Tasks synchronize through the shared Redux store', async () => {
    const user = userEvent.setup();

    global.fetch = jest.fn(async (url, options = {}) => {
      if (String(url).includes('/api/calendarific')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ meta: { code: 200 }, response: { holidays: [] } })
        };
      }

      if (options.method === 'PATCH' && String(url).includes('/tasks/101')) {
        const body = JSON.parse(options.body);
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 101,
            title: 'File tax return',
            category: 'Bills',
            priority: 'High',
            dueDate: '2026-04-20',
            userId: 'usr-test',
            ...body
          })
        };
      }

      return {
        ok: true,
        status: 200,
        json: async () => []
      };
    });

    const store = configureStore({
      reducer: {
        tasks: tasksReducer
      },
      preloadedState: {
        tasks: {
          tasks: [
            {
              id: 101,
              title: 'File tax return',
              category: 'Bills',
              priority: 'High',
              dueDate: '2026-04-20',
              completed: false,
              userId: 'usr-test'
            }
          ],
          loading: false,
          error: null,
          loadedUserId: 'usr-test'
        }
      }
    });

    const { unmount } = render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/tasks']}>
          <Tasks />
        </MemoryRouter>
      </Provider>
    );

    const completeBtn = await screen.findByRole('button', { name: /complete/i });
    await user.click(completeBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /mark incomplete/i })).toBeInTheDocument();
    });

    unmount();

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Dashboard />
        </MemoryRouter>
      </Provider>
    );

    expect(await screen.findByText(/1 of 1 tasks completed/i)).toBeInTheDocument();
    expect(screen.getAllByText('100%').length).toBeGreaterThanOrEqual(1);
  });

  test('JSON Server fetching handles failed responses and recovers on retry', async () => {
    const user = userEvent.setup();

    global.fetch = jest.fn(async () => ({
      ok: false,
      status: 500,
      json: async () => ({})
    }));

    await expect(getUserRecords('tasks', 'usr-test')).rejects.toThrow(
      /request failed \(500\)/i
    );

    const store = configureStore({
      reducer: {
        tasks: tasksReducer
      },
      preloadedState: {
        tasks: {
          tasks: [],
          loading: false,
          error: 'Request failed (500): Unable to load data.',
          loadedUserId: null
        }
      }
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/tasks']}>
          <Tasks />
        </MemoryRouter>
      </Provider>
    );

    expect(screen.getByText(/unable to load tasks/i)).toBeInTheDocument();
    expect(screen.queryByText(/no tasks yet/i)).not.toBeInTheDocument();

    global.fetch = jest.fn(async (url) => {
      if (String(url).includes('/tasks?userId=usr-test')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              id: 201,
              title: 'Recovered server task',
              category: 'Work',
              priority: 'Medium',
              dueDate: '2026-05-01',
              completed: false,
              userId: 'usr-test'
            }
          ]
        };
      }

      return {
        ok: true,
        status: 200,
        json: async () => []
      };
    });

    await user.click(screen.getAllByRole('button', { name: /^retry$/i })[0]);

    expect(await screen.findByText('Recovered server task')).toBeInTheDocument();
    expect(screen.queryByText(/unable to load tasks/i)).not.toBeInTheDocument();
  });
});
