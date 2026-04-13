import axios from "axios";
import { apiClient, getAxiosErrorMessage } from "./tasksApi";
import { isApiErrorPayload } from "./types";

const apiBase =
  typeof import.meta.env.VITE_API_URL === "string" &&
  import.meta.env.VITE_API_URL.length > 0
    ? import.meta.env.VITE_API_URL.replace(/\/$/, "")
    : "";

function workloadUrl(): string {
  if (apiBase) return `${apiBase}/api/v1/llm/workload-summary`;
  return "/api/v1/llm/workload-summary";
}

export interface PrioritySuggestionResponse {
  suggestion: "low" | "medium" | "high";
  reasoning: string;
}

function friendlyLlmMessage(code: string, fallback: string): string {
  switch (code) {
    case "LLM_PARSE_ERROR":
      return "The AI returned an unexpected format. Please try again.";
    case "LLM_TIMEOUT":
      return "The AI took too long to respond. Try again in a moment.";
    case "LLM_API_ERROR":
      return fallback || "The AI service is unavailable. Check your API key or try later.";
    default:
      return fallback || "Something went wrong with the AI feature.";
  }
}

export function getLlmErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (isApiErrorPayload(data)) {
      const { code, message } = data.error;
      if (
        code === "LLM_PARSE_ERROR" ||
        code === "LLM_TIMEOUT" ||
        code === "LLM_API_ERROR"
      ) {
        return friendlyLlmMessage(code, message);
      }
    }
  }
  return getAxiosErrorMessage(error);
}

export const LlmApiService = {
  async categorize(taskId: number): Promise<{ suggestion: string }> {
    const { data } = await apiClient.post<{ suggestion: string }>(
      "/api/v1/llm/categorize",
      { taskId },
    );
    return data;
  },

  async decompose(taskId: number): Promise<{ subtasks: string[] }> {
    const { data } = await apiClient.post<{ subtasks: string[] }>(
      "/api/v1/llm/decompose",
      { taskId },
    );
    return data;
  },

  async suggestPriority(
    taskId: number,
  ): Promise<PrioritySuggestionResponse> {
    const { data } = await apiClient.post<PrioritySuggestionResponse>(
      "/api/v1/llm/suggest-priority",
      { taskId },
    );
    return data;
  },

  /**
   * Streams workload summary via SSE (fetch + ReadableStream).
   */
  async streamWorkloadSummary(options: {
    onChunk: (text: string) => void;
    onDone: () => void;
    onError: (message: string) => void;
  }): Promise<void> {
    const { onChunk, onDone, onError } = options;
    const headers: Record<string, string> = {
      Accept: "text/event-stream",
      "Content-Type": "application/json",
    };
    const res = await fetch(workloadUrl(), {
      method: "POST",
      headers,
      body: "{}",
      credentials: "same-origin",
    });

    if (!res.ok) {
      let msg = `Request failed (${res.status})`;
      try {
        const j = (await res.json()) as unknown;
        if (isApiErrorPayload(j)) {
          msg = friendlyLlmMessage(j.error.code, j.error.message);
        }
      } catch {
        /* ignore */
      }
      onError(msg);
      return;
    }

    const reader = res.body?.getReader();
    if (!reader) {
      onError("Streaming is not supported in this browser.");
      return;
    }

    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const block of parts) {
          const line = block.trim();
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6);
          let payload: unknown;
          try {
            payload = JSON.parse(jsonStr) as unknown;
          } catch {
            continue;
          }
          if (
            typeof payload === "object" &&
            payload !== null &&
            "error" in payload
          ) {
            const err = (payload as { error?: { code?: string; message?: string } })
              .error;
            onError(
              friendlyLlmMessage(
                err?.code ?? "LLM_API_ERROR",
                err?.message ?? "Stream error",
              ),
            );
            return;
          }
          if (
            typeof payload === "object" &&
            payload !== null &&
            "text" in payload &&
            typeof (payload as { text: unknown }).text === "string"
          ) {
            onChunk((payload as { text: string }).text);
          }
          if (
            typeof payload === "object" &&
            payload !== null &&
            "done" in payload &&
            (payload as { done: unknown }).done === true
          ) {
            onDone();
            return;
          }
        }
      }
      onDone();
    } catch (e) {
      onError(
        e instanceof Error ? e.message : "Failed to read AI summary stream.",
      );
    }
  },
};
