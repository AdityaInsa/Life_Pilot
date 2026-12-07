import { configureStore } from '@reduxjs/toolkit';
import tasksReducer from './tasksSlice.js';

export const store = configureStore({
  reducer: {
    tasks: tasksReducer
  }
});

store.subscribe(() => {
  try {
    const state = store.getState();
    localStorage.setItem('tasks', JSON.stringify(state.tasks.tasks));
  } catch {
    void null;
  }
});

export default store;
