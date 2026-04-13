import { useCallback, useState } from "react";
import { getLlmErrorMessage, LlmApiService } from "../api/llmApi";
import { getAxiosErrorMessage, tasksApi } from "../api/tasksApi";
import type { Task, TaskPriority, TaskStatus } from "../types/task";

const priorityStyles: Record<TaskPriority, string> = {
  low: "bg-blue-100 text-blue-800 ring-blue-200",
  medium: "bg-amber-100 text-amber-900 ring-amber-200",
  high: "bg-red-100 text-red-800 ring-red-200",
};

const statusStyles: Record<TaskStatus, string> = {
  pending: "bg-slate-100 text-slate-700 ring-slate-200",
  in_progress: "bg-yellow-100 text-yellow-900 ring-yellow-200",
  done: "bg-green-100 text-green-800 ring-green-200",
};

const statusLabels: Record<TaskStatus, string> = {
  pending: "Pending",
  in_progress: "In progress",
  done: "Done",
};

function formatDueDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = iso.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    try {
      return new Date(iso).toLocaleDateString();
    } catch {
      return iso;
    }
  }
  return d;
}

interface TaskCardProps {
  task: Task;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onRefresh: () => void | Promise<void>;
}

export function TaskCard({
  task,
  onEdit,
  onDelete,
  onRefresh,
}: TaskCardProps) {
  const due = formatDueDate(task.dueDate);

  const [catLoading, setCatLoading] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);
  const [catSuggestion, setCatSuggestion] = useState<string | null>(null);

  const [subLoading, setSubLoading] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [subtasks, setSubtasks] = useState<string[] | null>(null);
  const [selectedSubIdx, setSelectedSubIdx] = useState<Set<number>>(
    () => new Set(),
  );
  const [addSubsLoading, setAddSubsLoading] = useState(false);

  const dismissCategory = useCallback(() => {
    setCatSuggestion(null);
    setCatError(null);
  }, []);

  const onSuggestCategory = useCallback(async () => {
    setCatLoading(true);
    setCatError(null);
    try {
      const { suggestion } = await LlmApiService.categorize(task.id);
      setCatSuggestion(suggestion);
    } catch (e) {
      setCatError(getLlmErrorMessage(e));
    } finally {
      setCatLoading(false);
    }
  }, [task.id]);

  const onAcceptCategory = useCallback(async () => {
    if (!catSuggestion) return;
    try {
      await tasksApi.update(task.id, { category: catSuggestion });
      setCatSuggestion(null);
      await onRefresh();
    } catch (e) {
      setCatError(getAxiosErrorMessage(e));
    }
  }, [catSuggestion, onRefresh, task.id]);

  const onDecompose = useCallback(async () => {
    setSubLoading(true);
    setSubError(null);
    try {
      const { subtasks: list } = await LlmApiService.decompose(task.id);
      setSubtasks(list);
      setSelectedSubIdx(new Set(list.map((_, i) => i)));
    } catch (e) {
      setSubError(getLlmErrorMessage(e));
    } finally {
      setSubLoading(false);
    }
  }, [task.id]);

  const toggleSub = useCallback((idx: number) => {
    setSelectedSubIdx((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }, []);

  const dismissSubtasks = useCallback(() => {
    setSubtasks(null);
    setSubError(null);
  }, []);

  const addSelectedSubtasks = useCallback(async () => {
    if (!subtasks?.length) return;
    setAddSubsLoading(true);
    setSubError(null);
    try {
      const toAdd = subtasks.filter((_, i) => selectedSubIdx.has(i));
      for (const title of toAdd) {
        await tasksApi.create({
          title,
          description: null,
          priority: task.priority,
          status: "pending",
          dueDate: null,
        });
      }
      setSubtasks(null);
      await onRefresh();
    } catch (e) {
      setSubError(getAxiosErrorMessage(e));
    } finally {
      setAddSubsLoading(false);
    }
  }, [onRefresh, selectedSubIdx, subtasks, task.priority]);

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-lg font-semibold text-slate-900">{task.title}</h3>
        <div className="flex flex-wrap gap-2">
          {task.category ? (
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-800 ring-1 ring-indigo-200">
              {task.category}
            </span>
          ) : null}
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${priorityStyles[task.priority]}`}
          >
            {task.priority}
          </span>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusStyles[task.status]}`}
          >
            {statusLabels[task.status]}
          </span>
        </div>
      </div>
      {task.description ? (
        <p className="text-sm leading-relaxed text-slate-600">{task.description}</p>
      ) : (
        <p className="text-sm italic text-slate-400">No description</p>
      )}

      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={() => void onSuggestCategory()}
          disabled={catLoading}
          className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-800 hover:bg-violet-100 disabled:opacity-50"
        >
          {catLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-violet-400 border-t-transparent" />
              Suggesting…
            </span>
          ) : (
            "Suggest category"
          )}
        </button>
        <button
          type="button"
          onClick={() => void onDecompose()}
          disabled={subLoading}
          className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 disabled:opacity-50"
        >
          {subLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-teal-400 border-t-transparent" />
              Breaking down…
            </span>
          ) : (
            "Break into subtasks"
          )}
        </button>
      </div>

      {catError ? (
        <p className="text-sm text-red-600">{catError}</p>
      ) : null}

      {catSuggestion !== null ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-violet-100 bg-violet-50/80 px-3 py-2">
          <span className="text-xs font-medium text-slate-600">Suggested:</span>
          <span className="inline-flex items-center rounded-full bg-violet-200 px-2.5 py-0.5 text-xs font-medium text-violet-900">
            {catSuggestion}
          </span>
          <button
            type="button"
            onClick={() => void onAcceptCategory()}
            className="rounded-md bg-violet-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-violet-800"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={dismissCategory}
            className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {subError ? (
        <p className="text-sm text-red-600">{subError}</p>
      ) : null}

      {subtasks !== null && subtasks.length > 0 ? (
        <div className="rounded-lg border border-teal-100 bg-teal-50/50 p-3">
          <p className="mb-2 text-xs font-medium text-teal-900">
            Subtasks (uncheck to exclude)
          </p>
          <ul className="mb-3 flex flex-col gap-2">
            {subtasks.map((st, i) => (
              <li key={`${i}-${st}`} className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={selectedSubIdx.has(i)}
                  onChange={() => toggleSub(i)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                <span className="text-sm text-slate-800">{st}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void addSelectedSubtasks()}
              disabled={addSubsLoading || selectedSubIdx.size === 0}
              className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {addSubsLoading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Adding…
                </span>
              ) : (
                "Add selected as tasks"
              )}
            </button>
            <button
              type="button"
              onClick={dismissSubtasks}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-white"
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-sm text-slate-500">
        <span>
          Due:{" "}
          <span className="font-medium text-slate-700">
            {due ?? "—"}
          </span>
        </span>
        <span className="text-xs text-slate-400">
          Created {new Date(task.createdAt).toLocaleString()}
        </span>
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => onEdit(task)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() => onDelete(task)}
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
        >
          Delete
        </button>
      </div>
    </article>
  );
}
