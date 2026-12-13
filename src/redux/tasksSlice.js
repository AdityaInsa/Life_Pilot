import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  tasks: [],
  loading: false,
  error: null,
  loadedUserId: null
};

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    setTasksLoading: (state, action) => {
      state.loading = Boolean(action.payload);
      if (state.loading) {
        state.error = null;
      }
    },
    setTasksError: (state, action) => {
      state.loading = false;
      state.error = action.payload || 'Failed to load tasks from server.';
    },
    setTasks: (state, action) => {
      const payload = action.payload;
      if (Array.isArray(payload)) {
        state.tasks = payload;
        state.loadedUserId = null;
      } else if (payload && Array.isArray(payload.tasks)) {
        state.tasks = payload.tasks;
        state.loadedUserId = payload.userId || null;
      } else {
        state.tasks = [];
        state.loadedUserId = null;
      }
      state.loading = false;
      state.error = null;
    },
    clearTasks: (state) => {
      state.tasks = [];
      state.loading = false;
      state.error = null;
      state.loadedUserId = null;
    },
    addTask: (state, action) => {
      const exists = state.tasks.some((t) => String(t.id) === String(action.payload.id));
      if (!exists) {
        state.tasks.push(action.payload);
      }
    },
    updateTask: (state, action) => {
      const index = state.tasks.findIndex((task) => String(task.id) === String(action.payload.id));
      if (index !== -1) {
        state.tasks[index] = { ...state.tasks[index], ...action.payload };
      }
    },
    deleteTask: (state, action) => {
      state.tasks = state.tasks.filter((task) => String(task.id) !== String(action.payload));
    },
    toggleTaskComplete: (state, action) => {
      const task = state.tasks.find((t) => String(t.id) === String(action.payload));
      if (task) {
        task.completed = !task.completed;
      }
    },
    setTaskCompleted: (state, action) => {
      const { id, completed, completedAt } = action.payload;
      const task = state.tasks.find((t) => String(t.id) === String(id));
      if (task) {
        task.completed = completed;
        if (completedAt !== undefined) {
          task.completedAt = completedAt;
        }
      }
    },
    resetTasks: (state, action) => {
      state.tasks = Array.isArray(action.payload) ? action.payload : [];
      state.loading = false;
      state.error = null;
    }
  }
});

export const {
  setTasksLoading,
  setTasksError,
  setTasks,
  clearTasks,
  addTask,
  updateTask,
  deleteTask,
  toggleTaskComplete,
  setTaskCompleted,
  resetTasks
} = tasksSlice.actions;

export default tasksSlice.reducer;
