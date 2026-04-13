import { useEffect, useState, type FormEvent } from "react";
import { getLlmErrorMessage, LlmApiService } from "../api/llmApi";
import { getAxiosErrorMessage, tasksApi } from "../api/tasksApi";
import { useTask } from "../hooks/useTask";
import type { TaskPriority, TaskStatus } from "../types/task";
import { LoadingSpinner } from "./LoadingSpinner";

interface TaskFormProps {
  open: boolean;
  taskId: number | null;
  onClose: () => void;
  onSaved: () => void;
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = iso.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "";
}

export function TaskForm({ open, taskId, onClose, onSaved }: TaskFormProps) {
  const { task, loading: loadingTask, error: loadError } = useTask(
    open ? taskId : null,
  );

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [status, setStatus] = useState<TaskStatus>("pending");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [priSuggestLoading, setPriSuggestLoading] = useState(false);
  const [priSuggestion, setPriSuggestion] = useState<{
    suggestion: TaskPriority;
    reasoning: string;
  } | null>(null);
  const [priSuggestError, setPriSuggestError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSaveError(null);
    if (taskId === null) {
      setTitle("");
      setDescription("");
      setPriority("medium");
      setStatus("pending");
      setDueDate("");
      setPriSuggestion(null);
      setPriSuggestError(null);
      return;
    }
    if (task) {
      setTitle(task.title);
      setDescription(task.description ?? "");
      setPriority(task.priority);
      setStatus(task.status);
      setDueDate(toDateInputValue(task.dueDate));
      setPriSuggestion(null);
      setPriSuggestError(null);
    }
  }, [open, taskId, task]);

  if (!open) return null;

  const isEdit = taskId !== null;
  const showLoader = isEdit && loadingTask;

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setSaveError("Title is required");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const due = dueDate.trim() === "" ? null : dueDate.trim();
      if (taskId === null) {
        await tasksApi.create({
          title: trimmed,
          description: description.trim() === "" ? null : description.trim(),
          priority,
          status,
          dueDate: due,
        });
      } else {
        await tasksApi.update(taskId, {
          title: trimmed,
          description: description.trim() === "" ? null : description.trim(),
          priority,
          status,
          dueDate: due,
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setSaveError(getAxiosErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-form-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2
            id="task-form-title"
            className="text-lg font-semibold text-slate-900"
          >
            {isEdit ? "Edit task" : "New task"}
          </h2>
        </div>
        <form onSubmit={(e) => void handleSubmit(e)} className="px-6 py-4">
          {showLoader ? (
            <LoadingSpinner label="Loading task…" />
          ) : loadError && isEdit ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {loadError}
            </p>
          ) : (
            <>
              {saveError ? (
                <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                  {saveError}
                </p>
              ) : null}
              <div className="flex flex-col gap-4">
                <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                  Title *
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    disabled={saving}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                  Description
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    disabled={saving}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
                  />
                </label>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                      Priority
                      <select
                        value={priority}
                        onChange={(e) =>
                          setPriority(e.target.value as TaskPriority)
                        }
                        disabled={saving}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </label>
                    {isEdit && taskId !== null && !showLoader ? (
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            void (async () => {
                              setPriSuggestLoading(true);
                              setPriSuggestError(null);
                              setPriSuggestion(null);
                              try {
                                const r = await LlmApiService.suggestPriority(
                                  taskId,
                                );
                                setPriSuggestion(r);
                              } catch (e) {
                                setPriSuggestError(getLlmErrorMessage(e));
                              } finally {
                                setPriSuggestLoading(false);
                              }
                            })();
                          }}
                          disabled={saving || priSuggestLoading}
                          className="w-fit rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
                        >
                          {priSuggestLoading ? (
                            <span className="inline-flex items-center gap-2">
                              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
                              Suggesting…
                            </span>
                          ) : (
                            "Suggest priority"
                          )}
                        </button>
                        {priSuggestError ? (
                          <p className="text-xs text-red-600">{priSuggestError}</p>
                        ) : null}
                        {priSuggestion ? (
                          <div className="rounded-lg border border-indigo-100 bg-indigo-50/80 px-3 py-2 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-slate-600">
                                Suggested:
                              </span>
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 font-medium capitalize ${
                                  priSuggestion.suggestion === "low"
                                    ? "bg-blue-100 text-blue-800"
                                    : priSuggestion.suggestion === "high"
                                      ? "bg-red-100 text-red-800"
                                      : "bg-amber-100 text-amber-900"
                                }`}
                              >
                                {priSuggestion.suggestion}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setPriority(priSuggestion.suggestion);
                                  setPriSuggestion(null);
                                }}
                                className="rounded-md bg-indigo-700 px-2 py-0.5 font-medium text-white hover:bg-indigo-800"
                              >
                                Apply
                              </button>
                              <button
                                type="button"
                                onClick={() => setPriSuggestion(null)}
                                className="rounded-md border border-slate-300 px-2 py-0.5 font-medium text-slate-700 hover:bg-white"
                              >
                                Dismiss
                              </button>
                            </div>
                            <p className="mt-2 text-slate-700">
                              {priSuggestion.reasoning}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                  <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                    Status
                    <select
                      value={status}
                      onChange={(e) =>
                        setStatus(e.target.value as TaskStatus)
                      }
                      disabled={saving}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">In progress</option>
                      <option value="done">Done</option>
                    </select>
                  </label>
                </div>
                <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                  Due date
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    disabled={saving}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
                  />
                </label>
              </div>
            </>
          )}
          <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                saving ||
                showLoader ||
                Boolean(loadError && isEdit) ||
                !title.trim()
              }
              className="inline-flex min-w-[100px] items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? (
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : isEdit ? (
                "Save"
              ) : (
                "Create"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
