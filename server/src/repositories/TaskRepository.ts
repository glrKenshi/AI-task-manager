import { and, asc, desc, eq, like, or } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { tasks } from "../db/schema.js";
import type { Task, TaskPriority, TaskStatus } from "../types/task.js";

export type ListTasksQuery = {
  status?: TaskStatus;
  priority?: TaskPriority;
  search?: string;
  sortBy: "createdAt" | "dueDate" | "title";
  order: "asc" | "desc";
};

function rowToTask(row: typeof tasks.$inferSelect): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    priority: row.priority as TaskPriority,
    status: row.status as TaskStatus,
    dueDate: row.dueDate,
    category: row.category ?? null,
    createdAt: row.createdAt,
  };
}

export class TaskRepository {
  constructor(private readonly db: Db) {}

  async findMany(query: ListTasksQuery): Promise<Task[]> {
    const conditions = [];

    if (query.status !== undefined) {
      conditions.push(eq(tasks.status, query.status));
    }
    if (query.priority !== undefined) {
      conditions.push(eq(tasks.priority, query.priority));
    }
    if (query.search !== undefined && query.search.trim() !== "") {
      const term = `%${query.search.trim()}%`;
      conditions.push(
        or(like(tasks.title, term), like(tasks.description, term)),
      );
    }

    const whereClause =
      conditions.length > 0 ? and(...conditions) : undefined;

    const sortColumn =
      query.sortBy === "title"
        ? tasks.title
        : query.sortBy === "dueDate"
          ? tasks.dueDate
          : tasks.createdAt;

    const orderFn = query.order === "asc" ? asc : desc;

    const rows = await this.db
      .select()
      .from(tasks)
      .where(whereClause)
      .orderBy(orderFn(sortColumn));

    return rows.map(rowToTask);
  }

  async findById(id: number): Promise<Task | null> {
    const rows = await this.db
      .select()
      .from(tasks)
      .where(eq(tasks.id, id))
      .limit(1);
    const row = rows[0];
    return row ? rowToTask(row) : null;
  }

  async create(data: {
    title: string;
    description: string | null;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate: string | null;
    category?: string | null;
  }): Promise<Task> {
    const inserted = await this.db
      .insert(tasks)
      .values({
        title: data.title,
        description: data.description,
        priority: data.priority,
        status: data.status,
        dueDate: data.dueDate,
        category: data.category ?? null,
      })
      .returning();

    const result = inserted[0];
    if (!result) {
      throw new Error("Insert did not return a row");
    }
    return rowToTask(result);
  }

  async update(
    id: number,
    data: Partial<{
      title: string;
      description: string | null;
      priority: TaskPriority;
      status: TaskStatus;
      dueDate: string | null;
      category: string | null;
    }>,
  ): Promise<Task | null> {
    const updated = await this.db
      .update(tasks)
      .set(data)
      .where(eq(tasks.id, id))
      .returning();

    const result = updated[0];
    return result ? rowToTask(result) : null;
  }

  async delete(id: number): Promise<boolean> {
    const deleted = await this.db
      .delete(tasks)
      .where(eq(tasks.id, id))
      .returning({ id: tasks.id });
    return deleted.length > 0;
  }

  /** All tasks for LLM workload summary (no filters). */
  async findAllOrdered(): Promise<Task[]> {
    const rows = await this.db
      .select()
      .from(tasks)
      .orderBy(desc(tasks.createdAt));
    return rows.map(rowToTask);
  }
}
