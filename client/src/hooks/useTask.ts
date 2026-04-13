import { useCallback, useEffect, useState } from "react";
import { getAxiosErrorMessage, tasksApi } from "../api/tasksApi";
import type { Task } from "../types/task";

export interface UseTaskResult {
  task: Task | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useTask(id: number | null): UseTaskResult {
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    if (id === null) {
      setTask(null);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await tasksApi.getById(id);
      setTask(data);
    } catch (e) {
      setError(getAxiosErrorMessage(e));
      setTask(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { task, loading, error, refetch };
}
