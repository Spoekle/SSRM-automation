import React, { createContext, useContext, useState, useCallback, useRef, useMemo } from 'react';
import log from '../utils/log';

// Types
export type TaskStatus = 'active' | 'completed' | 'cancelled' | 'error';

export interface Task {
  id: string;
  name: string;
  process: string;
  progress: number;
  status: TaskStatus;
  startedAt: Date;
  completedAt?: Date;
  onCancel?: () => void;
}

interface TaskContextType {
  tasks: Task[];
  activeTasks: Task[];
  completedTasks: Task[];
  activeCount: number;
  addTask: (name: string, onCancel?: () => void) => string;
  updateTask: (id: string, update: { process?: string; progress?: number }) => void;
  completeTask: (id: string) => void;
  cancelTask: (id: string) => void;
  failTask: (id: string) => void;
  removeTask: (id: string) => void;
  clearCompleted: () => void;
}

const TaskContext = createContext<TaskContextType | null>(null);

const MAX_COMPLETED_TASKS = 20;

/**
 * Keep every active task, plus at most MAX_COMPLETED_TASKS finished ones
 * (completed, cancelled or failed), preserving the existing newest-first order.
 */
const trimFinished = (list: Task[]): Task[] => {
  let finished = 0;
  return list.filter(t => t.status === 'active' || ++finished <= MAX_COMPLETED_TASKS);
};

export const TaskProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const idCounter = useRef(0);
  // Mirror of the latest tasks so callbacks can read them without running side effects in a setState updater
  const tasksRef = useRef<Task[]>(tasks);
  tasksRef.current = tasks;

  const addTask = useCallback((name: string, onCancel?: () => void): string => {
    const id = `task-${++idCounter.current}`;
    const task: Task = {
      id,
      name,
      process: '',
      progress: 0,
      status: 'active',
      startedAt: new Date(),
      onCancel,
    };
    setTasks(prev => [task, ...prev]);
    return id;
  }, []);

  const updateTask = useCallback((id: string, update: { process?: string; progress?: number }) => {
    setTasks(prev => prev.map(t =>
      t.id === id && t.status === 'active' ? { ...t, ...update } : t
    ));
  }, []);

  const finishTask = useCallback((id: string, status: Exclude<TaskStatus, 'active'>) => {
    setTasks(prev => trimFinished(prev.map(t =>
      t.id === id && t.status === 'active'
        ? { ...t, status, completedAt: new Date(), ...(status === 'completed' ? { progress: 100 } : {}) }
        : t
    )));
  }, []);

  const completeTask = useCallback((id: string) => finishTask(id, 'completed'), [finishTask]);
  const failTask = useCallback((id: string) => finishTask(id, 'error'), [finishTask]);

  const cancelTask = useCallback((id: string) => {
    const task = tasksRef.current.find(t => t.id === id);
    if (!task || task.status !== 'active') return;
    try {
      task.onCancel?.();
    } catch (e) {
      log.error('Error in task cancel handler:', e);
    }
    finishTask(id, 'cancelled');
  }, [finishTask]);

  const removeTask = useCallback((id: string) => {
    setTasks(prev => prev.filter(t => t.id !== id));
  }, []);

  const clearCompleted = useCallback(() => {
    setTasks(prev => prev.filter(t => t.status === 'active'));
  }, []);

  const value = useMemo<TaskContextType>(() => {
    const activeTasks = tasks.filter(t => t.status === 'active');
    return {
      tasks,
      activeTasks,
      completedTasks: tasks.filter(t => t.status !== 'active'),
      activeCount: activeTasks.length,
      addTask,
      updateTask,
      completeTask,
      cancelTask,
      failTask,
      removeTask,
      clearCompleted,
    };
  }, [tasks, addTask, updateTask, completeTask, cancelTask, failTask, removeTask, clearCompleted]);

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>;
};

export const useTasks = () => {
  const context = useContext(TaskContext);
  if (!context) {
    throw new Error('useTasks must be used within a TaskProvider');
  }
  return context;
};
