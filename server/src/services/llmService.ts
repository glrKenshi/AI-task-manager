import Anthropic, { APIConnectionTimeoutError, APIError } from "@anthropic-ai/sdk";
import { z } from "zod";
import { HttpError } from "../errors/HttpError.js";
import type { TaskRepository } from "../repositories/TaskRepository.js";
import type { Task, TaskPriority } from "../types/task.js";

/** @see https://docs.anthropic.com — model id requested for this project */
export const LLM_MODEL = "claude-sonnet-4-20250514" as const;

const LLM_TIMEOUT_MS = 30_000;

export const SYSTEM_PROMPT_CATEGORIZE =
  "You are a task categorization assistant. Given a task title and description, suggest a single short category label (1-2 words). Respond with only the category label, nothing else." as const;

export const SYSTEM_PROMPT_DECOMPOSE =
  "You are a productivity assistant. Break the given task into 3 to 5 concrete, actionable subtasks. Respond ONLY with a valid JSON array of strings. No explanation, no markdown, no preamble. Example: [\"Research options\", \"Write draft\", \"Review and send\"]" as const;

export const SYSTEM_PROMPT_SUGGEST_PRIORITY =
  'You are a task prioritization assistant. Given a task\'s title, description, and due date, suggest a priority level. Respond ONLY with valid JSON matching this schema: {"suggestion": "low"|"medium"|"high", "reasoning": "one sentence explanation"}. No markdown, no extra text.' as const;

export const SYSTEM_PROMPT_WORKLOAD_SUMMARY =
  "You are a productivity assistant. Given a list of tasks with their statuses, priorities, and due dates, provide a concise natural language summary (3-5 sentences) of the user's current workload. Mention overdue tasks, upcoming deadlines, and overall load distribution." as const;

const subtasksResponseSchema = z
  .array(z.string().min(1))
  .min(3)
  .max(5);

const prioritySuggestionSchema = z.object({
  suggestion: z.enum(["low", "medium", "high"]),
  reasoning: z.string().min(1),
});

export function formatTaskForLlm(task: Task): Record<string, unknown> {
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? "",
    priority: task.priority,
    status: task.status,
    dueDate: task.dueDate,
    category: task.category,
    createdAt: task.createdAt,
  };
}

function workloadTasksPayload(tasks: Task[]): Record<string, unknown>[] {
  return tasks.map((t) => formatTaskForLlm(t));
}

function assertApiKey(): void {
  if (!process.env.ANTHROPIC_API_KEY?.trim()) {
    throw new HttpError(
      "LLM_API_ERROR",
      "Anthropic API key is not configured. Set ANTHROPIC_API_KEY in server/.env.",
      503,
    );
  }
}

function createAnthropicClient(): Anthropic {
  assertApiKey();
  return new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY!,
    timeout: LLM_TIMEOUT_MS,
    maxRetries: 0,
  });
}

function mapAnthropicFailure(err: unknown): never {
  if (err instanceof APIConnectionTimeoutError) {
    throw new HttpError(
      "LLM_TIMEOUT",
      "The AI service did not respond in time. Please try again.",
      504,
    );
  }
  if (err instanceof APIError) {
    const status =
      typeof err.status === "number" && err.status >= 400 && err.status < 600
        ? err.status
        : 502;
    const message =
      err.message ||
      "The AI service returned an error. Please try again later.";
    throw new HttpError("LLM_API_ERROR", message, status);
  }
  if (err instanceof Error && err.name === "AbortError") {
    throw new HttpError(
      "LLM_TIMEOUT",
      "The AI request was cancelled or timed out.",
      504,
    );
  }
  throw err;
}

function extractTextContent(message: Anthropic.Messages.Message): string {
  const parts: string[] = [];
  for (const block of message.content) {
    if (block.type === "text") {
      parts.push(block.text);
    }
  }
  return parts.join("").trim();
}

function stripJsonFence(raw: string): string {
  const t = raw.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)```$/im.exec(t);
  if (fence?.[1]) return fence[1].trim();
  return t;
}

function parseJsonFromLlm(raw: string): unknown {
  const s = stripJsonFence(raw);
  return JSON.parse(s) as unknown;
}

export class LlmService {
  constructor(private readonly tasks: TaskRepository) {}

  private get client(): Anthropic {
    return createAnthropicClient();
  }

  async categorize(taskId: number): Promise<{ suggestion: string }> {
    const task = await this.tasks.findById(taskId);
    if (!task) {
      throw new HttpError("NOT_FOUND", "Task not found", 404);
    }

    const userContent = `Task data (JSON):\n${JSON.stringify(formatTaskForLlm(task), null, 2)}`;

    try {
      const message = await this.client.messages.create({
        model: LLM_MODEL,
        max_tokens: 128,
        system: SYSTEM_PROMPT_CATEGORIZE,
        messages: [{ role: "user", content: userContent }],
      });

      const text = extractTextContent(message);
      const suggestion = text.replace(/^["']|["']$/g, "").trim();
      if (!suggestion) {
        throw new HttpError(
          "LLM_PARSE_ERROR",
          "Could not read a category from the AI response.",
          502,
        );
      }
      return { suggestion };
    } catch (err) {
      if (err instanceof HttpError) throw err;
      mapAnthropicFailure(err);
    }
  }

  async decompose(taskId: number): Promise<{ subtasks: string[] }> {
    const task = await this.tasks.findById(taskId);
    if (!task) {
      throw new HttpError("NOT_FOUND", "Task not found", 404);
    }

    const userContent = `Task data (JSON):\n${JSON.stringify(formatTaskForLlm(task), null, 2)}`;

    try {
      const message = await this.client.messages.create({
        model: LLM_MODEL,
        max_tokens: 1024,
        system: SYSTEM_PROMPT_DECOMPOSE,
        messages: [{ role: "user", content: userContent }],
      });

      const raw = extractTextContent(message);
      let parsed: unknown;
      try {
        parsed = parseJsonFromLlm(raw);
      } catch {
        throw new HttpError(
          "LLM_PARSE_ERROR",
          "The AI did not return valid JSON for subtasks.",
          502,
        );
      }

      const subtasks = subtasksResponseSchema.safeParse(parsed);
      if (!subtasks.success) {
        throw new HttpError(
          "LLM_PARSE_ERROR",
          "The AI response did not match the expected subtask format.",
          502,
        );
      }

      return { subtasks: subtasks.data.map((s) => s.trim()).filter(Boolean) };
    } catch (err) {
      if (err instanceof HttpError) throw err;
      mapAnthropicFailure(err);
    }
  }

  async suggestPriority(taskId: number): Promise<{
    suggestion: TaskPriority;
    reasoning: string;
  }> {
    const task = await this.tasks.findById(taskId);
    if (!task) {
      throw new HttpError("NOT_FOUND", "Task not found", 404);
    }

    const userContent = `Task data (JSON):\n${JSON.stringify(formatTaskForLlm(task), null, 2)}`;

    try {
      const message = await this.client.messages.create({
        model: LLM_MODEL,
        max_tokens: 256,
        system: SYSTEM_PROMPT_SUGGEST_PRIORITY,
        messages: [{ role: "user", content: userContent }],
      });

      const raw = extractTextContent(message);
      let parsed: unknown;
      try {
        parsed = parseJsonFromLlm(raw);
      } catch {
        throw new HttpError(
          "LLM_PARSE_ERROR",
          "The AI did not return valid JSON for priority.",
          502,
        );
      }

      const validated = prioritySuggestionSchema.safeParse(parsed);
      if (!validated.success) {
        throw new HttpError(
          "LLM_PARSE_ERROR",
          "The AI response did not match the expected priority format.",
          502,
        );
      }

      return validated.data;
    } catch (err) {
      if (err instanceof HttpError) throw err;
      mapAnthropicFailure(err);
    }
  }

  async streamWorkloadSummary(
    onTextDelta: (chunk: string) => void,
  ): Promise<void> {
    const all = await this.tasks.findAllOrdered();
    const userContent = `Tasks (JSON array):\n${JSON.stringify(workloadTasksPayload(all), null, 2)}`;

    try {
      const stream = await this.client.messages.create({
        model: LLM_MODEL,
        max_tokens: 1024,
        system: SYSTEM_PROMPT_WORKLOAD_SUMMARY,
        messages: [{ role: "user", content: userContent }],
        stream: true,
      });

      for await (const event of stream) {
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          onTextDelta(event.delta.text);
        }
      }
    } catch (err) {
      if (err instanceof HttpError) throw err;
      mapAnthropicFailure(err);
    }
  }
}
