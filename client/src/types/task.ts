export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "pending" | "in_progress" | "done";

export interface Task {
  id: number;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  category: string | null;
  createdAt: string;
}

export type TaskSortField = "createdAt" | "dueDate" | "title";
export type SortOrder = "asc" | "desc";

export interface TaskListFilters {
  status: TaskStatus | "";
  priority: TaskPriority | "";
  search: string;
  sortBy: TaskSortField;
  order: SortOrder;
}

export interface CreateTaskInput {
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  category?: string | null;
}

export type UpdateTaskInput = Partial<CreateTaskInput>;
