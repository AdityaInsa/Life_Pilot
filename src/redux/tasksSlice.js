import { createSlice } from '@reduxjs/toolkit';
import {
  getInitialTasks,
  ensureDemoDataInitialized
} from '../utils/sampleData.js';

function loadSavedTasks() {
  if (typeof window === 'undefined') {
    return getInitialTasks();
  }

  // Ensure demo dataset is initialized for the current demo version
  ensureDemoDataInitialized();

  const savedTasks = localStorage.getItem('tasks');

  if (savedTasks !== null) {
    try {
      const parsedTasks = JSON.parse(savedTasks);
      if (Array.isArray(parsedTasks)) {
        return parsedTasks;
      }
    } catch {
      return getInitialTasks();
    }
  }

  return getInitialTasks();
}

const initialState = {
  tasks: loadSavedTasks()
};

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    addTask: (state, action) => {
      state.tasks.push(action.payload);
    },
    updateTask: (state, action) => {
      const index = state.tasks.findIndex((task) => task.id === action.payload.id);
      if (index !== -1) {
        state.tasks[index] = { ...state.tasks[index], ...action.payload };
      }
    },
    deleteTask: (state, action) => {
      state.tasks = state.tasks.filter((task) => task.id !== action.payload);
    },
    toggleTaskComplete: (state, action) => {
      const task = state.tasks.find((t) => t.id === action.payload);
      if (task) {
        task.completed = !task.completed;
      }
    },
    setTaskCompleted: (state, action) => {
      const { id, completed } = action.payload;
      const task = state.tasks.find((t) => t.id === id);
      if (task) {
        task.completed = completed;
      }
    },
    resetTasks: (state, action) => {
      state.tasks = Array.isArray(action.payload) ? action.payload : getInitialTasks();
    }
  }
});

export const {
  addTask,
  updateTask,
  deleteTask,
  toggleTaskComplete,
  setTaskCompleted,
  resetTasks
} = tasksSlice.actions;

export default tasksSlice.reducer;
