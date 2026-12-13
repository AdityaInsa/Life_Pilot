import TaskCard from './TaskCard';

function TaskList({
  tasks,
  onToggleComplete,
  onDeleteTask,
  onEditTask,
  editingTaskId,
  documents = [],
  selectedTaskIds = [],
  onToggleSelect,
  isBulkProcessing = false,
  pendingTaskIds = []
}) {
  const taskList = Array.isArray(tasks) ? tasks : [];

  return (
    <div className="task-list-grid">
      {taskList.map((task) => {
        const isTaskPending =
          isBulkProcessing ||
          pendingTaskIds.some((pendingId) => String(pendingId) === String(task.id));

        return (
          <TaskCard
            key={task.id}
            task={task}
            onToggleComplete={onToggleComplete}
            onDeleteTask={onDeleteTask}
            onEditTask={onEditTask}
            isEditing={editingTaskId === task.id}
            documents={documents}
            isSelected={selectedTaskIds.some((id) => String(id) === String(task.id))}
            onToggleSelect={onToggleSelect}
            isBusy={isTaskPending}
          />
        );
      })}
    </div>
  );
}

export default TaskList;