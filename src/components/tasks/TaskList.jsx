import TaskCard from './TaskCard';

function TaskList({
  tasks,
  onToggleComplete,
  onDeleteTask,
  onEditTask,
  editingTaskId
}) {
  const taskList = Array.isArray(tasks) ? tasks : [];

  return (
    <div className="task-list-grid">
      {taskList.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          onToggleComplete={onToggleComplete}
          onDeleteTask={onDeleteTask}
          onEditTask={onEditTask}
          isEditing={editingTaskId === task.id}
        />
      ))}
    </div>
  );
}

export default TaskList;