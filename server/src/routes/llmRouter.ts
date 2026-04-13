import { Router } from "express";
import { HttpError } from "../errors/HttpError.js";
import type { LlmService } from "../services/llmService.js";
import type { ValidatedRequest } from "../middleware/validateRequest.js";
import { validateBody } from "../middleware/validateRequest.js";
import { z } from "zod";

const taskIdBodySchema = z.object({
  taskId: z.number().int().positive(),
});

type TaskIdBody = z.infer<typeof taskIdBodySchema>;

export function createLlmRouter(llmService: LlmService): Router {
  const router = Router();

  router.post(
    "/categorize",
    validateBody(taskIdBodySchema),
    (req: ValidatedRequest<unknown, TaskIdBody>, res, next) => {
      void (async () => {
        try {
          const body = req.validatedBody;
          if (!body) {
            next(new Error("Missing validated body"));
            return;
          }
          const result = await llmService.categorize(body.taskId);
          res.json(result);
        } catch (e) {
          next(e);
        }
      })();
    },
  );

  router.post(
    "/decompose",
    validateBody(taskIdBodySchema),
    (req: ValidatedRequest<unknown, TaskIdBody>, res, next) => {
      void (async () => {
        try {
          const body = req.validatedBody;
          if (!body) {
            next(new Error("Missing validated body"));
            return;
          }
          const result = await llmService.decompose(body.taskId);
          res.json(result);
        } catch (e) {
          next(e);
        }
      })();
    },
  );

  router.post(
    "/suggest-priority",
    validateBody(taskIdBodySchema),
    (req: ValidatedRequest<unknown, TaskIdBody>, res, next) => {
      void (async () => {
        try {
          const body = req.validatedBody;
          if (!body) {
            next(new Error("Missing validated body"));
            return;
          }
          const result = await llmService.suggestPriority(body.taskId);
          res.json(result);
        } catch (e) {
          next(e);
        }
      })();
    },
  );

  router.post("/workload-summary", (_req, res, next) => {
    void (async () => {
      try {
        res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        res.setHeader("X-Accel-Buffering", "no");
        res.flushHeaders?.();

        await llmService.streamWorkloadSummary((chunk) => {
          res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
        });
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      } catch (err) {
        if (!res.headersSent) {
          next(err);
          return;
        }
        const message =
          err instanceof HttpError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Stream failed";
        const code =
          err instanceof HttpError ? err.code : "LLM_API_ERROR";
        const status = err instanceof HttpError ? err.status : 502;
        res.write(
          `data: ${JSON.stringify({
            error: { code, message, status },
          })}\n\n`,
        );
        res.end();
      }
    })();
  });

  return router;
}
