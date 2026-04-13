import { useCallback, useEffect, useState } from "react";
import { getAxiosErrorMessage, tasksApi } from "../api/tasksApi";
import type { Task, TaskListFilters } from "../types/task";

export interface UseTasksResult {
  tasks: Task[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useTasks(filters: TaskListFilters): UseTasksResult {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await tasksApi.list(filters);
      setTasks(data);
    } catch (e) {
      setError(getAxiosErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { tasks, loading, error, refetch };
}
