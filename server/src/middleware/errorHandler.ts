import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { HttpError } from "../errors/HttpError.js";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    const message = err.errors.map((e) => e.message).join("; ") || "Invalid input";
    res.status(422).json({
      error: {
        code: "VALIDATION_ERROR",
        message,
        status: 422,
      },
    });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        status: err.status,
      },
    });
    return;
  }

  const message =
    err instanceof Error ? err.message : "An unexpected error occurred";
  console.error(err);
  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message,
      status: 500,
    },
  });
}
