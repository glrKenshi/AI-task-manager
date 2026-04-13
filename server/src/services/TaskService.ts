import type { TaskRepository } from "../repositories/TaskRepository.js";
import type { ListTasksQuery } from "../repositories/TaskRepository.js";
import type { Task, TaskPriority, TaskStatus } from "../types/task.js";
import { HttpError } from "../errors/HttpError.js";

export class TaskService {
  constructor(private readonly tasks: TaskRepository) {}

  async listTasks(query: ListTasksQuery): Promise<Task[]> {
    return this.tasks.findMany(query);
  }

  async getTask(id: number): Promise<Task> {
    const task = await this.tasks.findById(id);
    if (!task) {
      throw new HttpError("NOT_FOUND", "Task not found", 404);
    }
    return task;
  }

  async createTask(input: {
    title: string;
    description: string | null;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate: string | null;
    category?: string | null;
  }): Promise<Task> {
    return this.tasks.create(input);
  }

  async updateTask(
    id: number,
    patch: Partial<{
      title: string;
      description: string | null;
      priority: TaskPriority;
      status: TaskStatus;
      dueDate: string | null;
      category: string | null;
    }>,
  ): Promise<Task> {
    const existing = await this.tasks.findById(id);
    if (!existing) {
      throw new HttpError("NOT_FOUND", "Task not found", 404);
    }

    const updates = Object.fromEntries(
      Object.entries(patch).filter(([, v]) => v !== undefined),
    ) as Partial<{
      title: string;
      description: string | null;
      priority: TaskPriority;
      status: TaskStatus;
      dueDate: string | null;
      category: string | null;
    }>;

    if (Object.keys(updates).length === 0) {
      return existing;
    }

    const updated = await this.tasks.update(id, updates);
    if (!updated) {
      throw new HttpError("NOT_FOUND", "Task not found", 404);
    }
    return updated;
  }

  async deleteTask(id: number): Promise<void> {
    const deleted = await this.tasks.delete(id);
    if (!deleted) {
      throw new HttpError("NOT_FOUND", "Task not found", 404);
    }
  }
}
