import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TaskForm from '../components/tasks/TaskForm';

describe('TaskForm validation and submission UI', () => {
  test('Task creation form validates required fields and submits valid task data', async () => {
    const user = userEvent.setup();
    const mockOnAddTask = jest.fn().mockResolvedValue({});

    render(
      <TaskForm
        onAddTask={mockOnAddTask}
        categories={['Work', 'Personal']}
        documents={[]}
      />
    );

    await user.click(screen.getByRole('button', { name: /add task/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/please enter a task title/i);
    expect(mockOnAddTask).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/task title/i), 'Renew health policy');
    await user.selectOptions(screen.getByLabelText(/category \*/i), 'Personal');
    await user.selectOptions(screen.getByLabelText(/priority \*/i), 'High');
    await user.type(screen.getByLabelText(/due date/i), '2026-05-15');

    await user.click(screen.getByRole('button', { name: /add task/i }));

    expect(mockOnAddTask).toHaveBeenCalledTimes(1);
    expect(mockOnAddTask).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Renew health policy',
        category: 'Personal',
        priority: 'High',
        dueDate: '2026-05-15',
        completed: false,
        documentId: null
      })
    );
  });
});
