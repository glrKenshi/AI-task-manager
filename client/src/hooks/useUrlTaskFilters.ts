import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  SortOrder,
  TaskListFilters,
  TaskSortField,
  TaskPriority,
  TaskStatus,
} from "../types/task";

function parseStatus(value: string | null): TaskStatus | "" {
  if (value === "pending" || value === "in_progress" || value === "done") {
    return value;
  }
  return "";
}

function parsePriority(value: string | null): TaskPriority | "" {
  if (value === "low" || value === "medium" || value === "high") {
    return value;
  }
  return "";
}

function parseSortField(value: string | null): TaskSortField {
  if (value === "dueDate" || value === "title") return value;
  return "createdAt";
}

function parseOrder(value: string | null): SortOrder {
  return value === "asc" ? "asc" : "desc";
}

export function readFiltersFromSearch(search: string): TaskListFilters {
  const p = new URLSearchParams(search);
  return {
    status: parseStatus(p.get("status")),
    priority: parsePriority(p.get("priority")),
    search: p.get("search") ?? "",
    sortBy: parseSortField(p.get("sortBy")),
    order: parseOrder(p.get("order")),
  };
}

function buildSearchString(filters: TaskListFilters): string {
  const p = new URLSearchParams();
  if (filters.status) p.set("status", filters.status);
  if (filters.priority) p.set("priority", filters.priority);
  if (filters.search.trim()) p.set("search", filters.search.trim());
  if (filters.sortBy !== "createdAt") p.set("sortBy", filters.sortBy);
  if (filters.order !== "desc") p.set("order", filters.order);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export function useUrlTaskFilters() {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const onPop = (): void => setVersion((v) => v + 1);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const filters = useMemo(
    () => readFiltersFromSearch(window.location.search),
    [version],
  );

  const setFilters = useCallback((update: Partial<TaskListFilters>) => {
    const next: TaskListFilters = {
      ...readFiltersFromSearch(window.location.search),
      ...update,
    };
    const url = `${window.location.pathname}${buildSearchString(next)}`;
    window.history.replaceState(null, "", url);
    setVersion((v) => v + 1);
  }, []);

  return { filters, setFilters };
}
