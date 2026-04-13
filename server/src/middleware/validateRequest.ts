import type { NextFunction, Request, Response } from "express";
import type { ZodSchema } from "zod";

export interface ValidatedRequest<TParams = unknown, TBody = unknown, TQuery = unknown>
  extends Request {
  validatedParams?: TParams;
  validatedBody?: TBody;
  validatedQuery?: TQuery;
}

export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    (req as ValidatedRequest<unknown, unknown, T>).validatedQuery = parsed.data;
    next();
  };
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    (req as ValidatedRequest<unknown, T>).validatedBody = parsed.data;
    next();
  };
}

export function validateParams<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    (req as ValidatedRequest<T>).validatedParams = parsed.data;
    next();
  };
}
