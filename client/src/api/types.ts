export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    status: number;
  };
}

export function isApiErrorPayload(data: unknown): data is ApiErrorPayload {
  if (typeof data !== "object" || data === null) return false;
  const err = (data as ApiErrorPayload).error;
  return (
    typeof err === "object" &&
    err !== null &&
    typeof err.code === "string" &&
    typeof err.message === "string" &&
    typeof err.status === "number"
  );
}
