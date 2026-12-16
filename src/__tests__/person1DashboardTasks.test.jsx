
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getRankedActionItems } from '../utils/actionRanking';
import tasksReducer from '../redux/tasksSlice';
import Dashboard from '../pages/Dashboard/Dashboard';
import Tasks from '../pages/Tasks/Tasks';

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  localStorage.clear();
});

test('Smart Action Center ranks tasks according to urgency', () => {
  const baseDate = new Date(2026, 3, 10);

  const tasks = [
    {
      id: 1,
      title: 'Tomorrow task',
      priority: 'High',
      dueDate: '2026-04-11',
      completed: false
    },
    {
      id: 2,
      title: 'Overdue task',
      priority: 'High',
      dueDate: '2026-04-08',
      completed: false
    },
    {
      id: 3,
      title: 'Today task',
      priority: 'Medium',
      dueDate: '2026-04-10',
      completed: false
    },
    {
      id: 4,
      title: 'Completed task',
      priority: 'High',
      dueDate: '2026-04-01',
      completed: true
    }
  ];

  const result = getRankedActionItems(tasks, [], baseDate);

  expect(result.map(task => task.title)).toEqual([
    'Overdue task',
    'Today task',
    'Tomorrow task'
  ]);
});

test('Task validation, creation and completion synchronize with Dashboard', async () => {
  const user = userEvent.setup();

  localStorage.setItem(
    'lifepilot_current_user',
    JSON.stringify({
      id: 'usr-test',
      name: 'Test User',
      email: 'test@example.in'
    })
  );

  let savedTask;

  global.fetch = jest.fn(async (url, options = {}) => {
    if (String(url).includes('/api/calendarific')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          meta: { code: 200 },
          response: { holidays: [] }
        })
      };
    }

    if (options.method === 'POST') {
      savedTask = JSON.parse(options.body);
      return {
        ok: true,
        status: 200,
        json: async () => savedTask
      };
    }

    if (options.method === 'PATCH') {
      savedTask = {
        ...savedTask,
        ...JSON.parse(options.body)
      };

      return {
        ok: true,
        status: 200,
        json: async () => savedTask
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
        tasks: [],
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

  await user.click(
    screen.getByRole('button', { name: /^\+ add task$/i })
  );

  const form = within(screen.getByRole('dialog'));

  await user.click(
    form.getByRole('button', { name: /^add task$/i })
  );

  expect(form.getByRole('alert')).toHaveTextContent(
    /please enter a task title/i
  );

  expect(store.getState().tasks.tasks).toHaveLength(0);

  await user.type(
    form.getByLabelText(/task title/i),
    'Pay electricity bill'
  );

  await user.selectOptions(
    form.getByLabelText(/category \*/i),
    'Bills'
  );

  await user.selectOptions(
    form.getByLabelText(/priority \*/i),
    'High'
  );

  await user.type(
    form.getByLabelText(/due date/i),
    '2026-05-15'
  );

  await user.click(
    form.getByRole('button', { name: /^add task$/i })
  );

  expect(
    await screen.findByText('Pay electricity bill')
  ).toBeInTheDocument();

  expect(store.getState().tasks.tasks).toHaveLength(1);

  await user.click(
    screen.getByRole('button', { name: /complete/i })
  );

  expect(
    await screen.findByRole('button', {
      name: /mark incomplete/i
    })
  ).toBeInTheDocument();

  expect(
    store.getState().tasks.tasks[0].completed
  ).toBe(true);

  unmount();

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Dashboard />
      </MemoryRouter>
    </Provider>
  );

  expect(
    await screen.findByText(/1 of 1 tasks completed/i)
  ).toBeInTheDocument();

  expect(
    screen.getByLabelText('Task completion 100%')
  ).toBeInTheDocument();
});
