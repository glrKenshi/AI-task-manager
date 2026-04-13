import { useState } from "react";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { LoadingSpinner } from "../components/LoadingSpinner";
import { TaskCard } from "../components/TaskCard";
import { TaskFilters } from "../components/TaskFilters";
import { TaskForm } from "../components/TaskForm";
import { WorkloadSummaryModal } from "../components/WorkloadSummaryModal";
import { getAxiosErrorMessage, tasksApi } from "../api/tasksApi";
import { useTasks } from "../hooks/useTasks";
import { useUrlTaskFilters } from "../hooks/useUrlTaskFilters";
import type { Task } from "../types/task";

export function HomePage() {
  const { filters, setFilters } = useUrlTaskFilters();
  const { tasks, loading, error, refetch } = useTasks(filters);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [workloadOpen, setWorkloadOpen] = useState(false);

  const openCreate = (): void => {
    setEditingId(null);
    setFormOpen(true);
  };

  const openEdit = (task: Task): void => {
    setEditingId(task.id);
    setFormOpen(true);
  };

  const closeForm = (): void => {
    setFormOpen(false);
    setEditingId(null);
  };

  const confirmDelete = async (): Promise<void> => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await tasksApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      await refetch();
    } catch (e) {
      setDeleteError(getAxiosErrorMessage(e));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Task Manager
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Organize work with priorities, statuses, and due dates.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setWorkloadOpen(true)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50"
            >
              Workload summary
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              Add Task
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        <TaskFilters
          filters={filters}
          onChange={(patch) => setFilters(patch)}
          disabled={loading}
        />

        {error ? (
          <div
            className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            role="alert"
          >
            {error}
          </div>
        ) : null}

        {deleteError ? (
          <div
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            role="alert"
          >
            {deleteError}
          </div>
        ) : null}

        <div className="mt-8">
          {loading ? (
            <LoadingSpinner label="Loading tasks…" />
          ) : tasks.length === 0 ? (
            <EmptyState message="No tasks match your filters." />
          ) : (
            <ul className="flex flex-col gap-4">
              {tasks.map((task) => (
                <li key={task.id}>
                  <TaskCard
                    task={task}
                    onEdit={openEdit}
                    onRefresh={() => void refetch()}
                    onDelete={(t) => {
                      setDeleteError(null);
                      setDeleteTarget(t);
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      <TaskForm
        open={formOpen}
        taskId={editingId}
        onClose={closeForm}
        onSaved={() => void refetch()}
      />

      <WorkloadSummaryModal
        open={workloadOpen}
        onClose={() => setWorkloadOpen(false)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete task?"
        message={
          deleteTarget
            ? `Are you sure you want to delete “${deleteTarget.title}”? This cannot be undone.`
            : ""
        }
        loading={deleteLoading}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deleteLoading) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
      />
    </div>
  );
}
