import { getRankedActionItems } from '../utils/actionRanking';
import tasksReducer, { setTaskCompleted } from '../redux/tasksSlice';

describe('Smart Action Center ranking and Redux task completion', () => {
  test('Smart Action Center priority ranking orders overdue, today, tomorrow, and distant items correctly', () => {
    const baseDate = new Date(2026, 3, 10);
    const sampleTasks = [
      {
        id: 't-distant',
        title: 'Distant task',
        priority: 'Low',
        dueDate: '2026-05-25',
        completed: false
      },
      {
        id: 't-today',
        title: 'Today task',
        priority: 'Medium',
        dueDate: '2026-04-10',
        completed: false
      },
      {
        id: 't-overdue',
        title: 'Overdue task',
        priority: 'High',
        dueDate: '2026-04-08',
        completed: false
      },
      {
        id: 't-tomorrow',
        title: 'Tomorrow task',
        priority: 'High',
        dueDate: '2026-04-11',
        completed: false
      },
      {
        id: 't-done',
        title: 'Completed task',
        priority: 'High',
        dueDate: '2026-04-01',
        completed: true
      }
    ];

    const ranked = getRankedActionItems(sampleTasks, [], baseDate);

    expect(ranked.map((item) => item.title)).toEqual([
      'Overdue task',
      'Today task',
      'Tomorrow task',
      'Distant task'
    ]);
    expect(ranked[0].score.urgencyTier).toBe('overdue');
    expect(ranked[1].score.urgencyTier).toBe('today');
  });

  test('Redux task completion updates selected task without altering other tasks', () => {
    const initialState = {
      tasks: [
        {
          id: 1,
          title: 'Pay electricity bill',
          completed: false,
          completedAt: null,
          userId: 'usr-test'
        },
        {
          id: 2,
          title: 'Renew vehicle PUC',
          completed: false,
          completedAt: null,
          userId: 'usr-test'
        }
      ],
      loading: false,
      error: null,
      loadedUserId: 'usr-test'
    };

    const nextState = tasksReducer(
      initialState,
      setTaskCompleted({ id: 1, completed: true, completedAt: '2026-04-10' })
    );

    expect(nextState.tasks[0].completed).toBe(true);
    expect(nextState.tasks[0].completedAt).toBe('2026-04-10');
    expect(nextState.tasks[1].completed).toBe(false);
    expect(nextState.tasks[1].completedAt).toBeNull();
  });
});
