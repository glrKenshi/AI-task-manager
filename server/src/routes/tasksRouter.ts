import { Router } from "express";
import type { TaskService } from "../services/TaskService.js";
import type { ValidatedRequest } from "../middleware/validateRequest.js";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middleware/validateRequest.js";
import {
  createTaskBodySchema,
  idParamSchema,
  listTasksQuerySchema,
  updateTaskBodySchema,
} from "./taskSchemas.js";
import type { z } from "zod";

type ListQuery = z.infer<typeof listTasksQuerySchema>;
type CreateBody = z.infer<typeof createTaskBodySchema>;
type UpdateBody = z.infer<typeof updateTaskBodySchema>;

export function createTasksRouter(taskService: TaskService): Router {
  const router = Router();

  router.get(
    "/",
    validateQuery(listTasksQuerySchema),
    (req: ValidatedRequest<unknown, unknown, ListQuery>, res, next) => {
      void (async () => {
        try {
          const q = req.validatedQuery;
          if (!q) {
            next(new Error("Missing validated query"));
            return;
          }
          const tasks = await taskService.listTasks({
            status: q.status,
            priority: q.priority,
            search: q.search,
            sortBy: q.sortBy,
            order: q.order,
          });
          res.json(tasks);
        } catch (e) {
          next(e);
        }
      })();
    },
  );

  router.get(
    "/:id",
    validateParams(idParamSchema),
    (req: ValidatedRequest<{ id: number }>, res, next) => {
      void (async () => {
        try {
          const id = req.validatedParams?.id;
          if (id === undefined) {
            next(new Error("Missing validated params"));
            return;
          }
          const task = await taskService.getTask(id);
          res.json(task);
        } catch (e) {
          next(e);
        }
      })();
    },
  );

  router.post(
    "/",
    validateBody(createTaskBodySchema),
    (req: ValidatedRequest<unknown, CreateBody>, res, next) => {
      void (async () => {
        try {
          const body = req.validatedBody;
          if (!body) {
            next(new Error("Missing validated body"));
            return;
          }
          const task = await taskService.createTask({
            title: body.title,
            description:
              body.description === undefined ? null : body.description,
            priority: body.priority,
            status: body.status,
            dueDate: body.dueDate,
            category:
              body.category === undefined ? null : body.category,
          });
          res.status(201).json(task);
        } catch (e) {
          next(e);
        }
      })();
    },
  );

  router.patch(
    "/:id",
    validateParams(idParamSchema),
    validateBody(updateTaskBodySchema),
    (req: ValidatedRequest<{ id: number }, UpdateBody>, res, next) => {
      void (async () => {
        try {
          const id = req.validatedParams?.id;
          const body = req.validatedBody;
          if (id === undefined || !body) {
            next(new Error("Missing validated params or body"));
            return;
          }
          const task = await taskService.updateTask(id, body);
          res.json(task);
        } catch (e) {
          next(e);
        }
      })();
    },
  );

  router.delete(
    "/:id",
    validateParams(idParamSchema),
    (req: ValidatedRequest<{ id: number }>, res, next) => {
      void (async () => {
        try {
          const id = req.validatedParams?.id;
          if (id === undefined) {
            next(new Error("Missing validated params"));
            return;
          }
          await taskService.deleteTask(id);
          res.status(204).send();
        } catch (e) {
          next(e);
        }
      })();
    },
  );

  return router;
}
