import axios, { type AxiosError } from "axios";
import type { CreateTaskInput, Task, TaskListFilters, UpdateTaskInput } from "../types/task";
import { isApiErrorPayload, type ApiErrorPayload } from "./types";

const baseURL = import.meta.env.VITE_API_URL ?? "";

export const apiClient = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
});

function filtersToParams(filters: TaskListFilters): Record<string, string> {
  const params: Record<string, string> = {
    sortBy: filters.sortBy,
    order: filters.order,
  };
  if (filters.status) params.status = filters.status;
  if (filters.priority) params.priority = filters.priority;
  if (filters.search.trim()) params.search = filters.search.trim();
  return params;
}

export const tasksApi = {
  async list(filters: TaskListFilters): Promise<Task[]> {
    const { data } = await apiClient.get<Task[]>("/api/v1/tasks", {
      params: filtersToParams(filters),
    });
    return data;
  },

  async getById(id: number): Promise<Task> {
    const { data } = await apiClient.get<Task>(`/api/v1/tasks/${id}`);
    return data;
  },

  async create(input: CreateTaskInput): Promise<Task> {
    const { data } = await apiClient.post<Task>("/api/v1/tasks", input);
    return data;
  },

  async update(id: number, patch: UpdateTaskInput): Promise<Task> {
    const { data } = await apiClient.patch<Task>(`/api/v1/tasks/${id}`, patch);
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/api/v1/tasks/${id}`);
  },
};

export function getAxiosErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) {
    return error instanceof Error ? error.message : "Something went wrong";
  }
  const ax = error as AxiosError<unknown>;
  const body = ax.response?.data;
  if (isApiErrorPayload(body)) {
    return body.error.message;
  }
  if (typeof body === "object" && body !== null && "message" in body) {
    const m = (body as { message?: unknown }).message;
    if (typeof m === "string") return m;
  }
  if (ax.message) return ax.message;
  return "Request failed";
}

export type { ApiErrorPayload };
