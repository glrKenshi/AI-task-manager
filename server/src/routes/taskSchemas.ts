import { z } from "zod";

const prioritySchema = z.enum(["low", "medium", "high"]);
const statusSchema = z.enum(["pending", "in_progress", "done"]);

function emptyToUndefined(val: unknown): unknown {
  if (val === "" || val === undefined || val === null) {
    return undefined;
  }
  return val;
}

export const listTasksQuerySchema = z.object({
  status: z.preprocess(emptyToUndefined, statusSchema.optional()),
  priority: z.preprocess(emptyToUndefined, prioritySchema.optional()),
  search: z.preprocess(emptyToUndefined, z.string().trim().min(1).optional()),
  sortBy: z.preprocess(
    emptyToUndefined,
    z.enum(["createdAt", "dueDate", "title"]).optional(),
  ),
  order: z.preprocess(
    emptyToUndefined,
    z.enum(["asc", "desc"]).optional(),
  ),
}).transform((q) => ({
  status: q.status,
  priority: q.priority,
  search: q.search,
  sortBy: q.sortBy ?? "createdAt",
  order: q.order ?? "desc",
}));

export type ListTasksQueryInput = z.infer<typeof listTasksQuerySchema>;

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const createTaskBodySchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  description: z.union([z.string(), z.null()]).optional(),
  priority: prioritySchema,
  status: statusSchema,
  dueDate: z
    .union([z.string().trim().min(1), z.null()])
    .optional()
    .transform((v) => (v === undefined ? null : v)),
  category: z.union([z.string().trim().min(1), z.null()]).optional(),
});

export const updateTaskBodySchema = z
  .object({
    title: z.string().trim().min(1).optional(),
    description: z.union([z.string(), z.null()]).optional(),
    priority: prioritySchema.optional(),
    status: statusSchema.optional(),
    dueDate: z.union([z.string().trim().min(1), z.null()]).optional(),
    category: z.union([z.string().trim().min(1), z.null()]).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field is required",
  });
