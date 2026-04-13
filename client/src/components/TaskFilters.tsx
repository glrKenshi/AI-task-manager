import type { TaskListFilters, TaskPriority, TaskStatus } from "../types/task";

interface TaskFiltersProps {
  filters: TaskListFilters;
  onChange: (patch: Partial<TaskListFilters>) => void;
  disabled?: boolean;
}

const statusOptions: { value: TaskStatus | ""; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Done" },
];

const priorityOptions: { value: TaskPriority | ""; label: string }[] = [
  { value: "", label: "All priorities" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

const sortOptions: { value: TaskListFilters["sortBy"]; label: string }[] = [
  { value: "createdAt", label: "Created" },
  { value: "dueDate", label: "Due date" },
  { value: "title", label: "Title" },
];

export function TaskFilters({
  filters,
  onChange,
  disabled = false,
}: TaskFiltersProps) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:flex-wrap md:items-end">
      <label className="flex min-w-[160px] flex-1 flex-col gap-1 text-sm font-medium text-slate-700">
        Search
        <input
          type="search"
          value={filters.search}
          onChange={(e) => onChange({ search: e.target.value })}
          placeholder="Title or description…"
          disabled={disabled}
          className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
        />
      </label>
      <label className="flex min-w-[140px] flex-col gap-1 text-sm font-medium text-slate-700">
        Status
        <select
          value={filters.status}
          onChange={(e) =>
            onChange({
              status: e.target.value as TaskStatus | "",
            })
          }
          disabled={disabled}
          className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
        >
          {statusOptions.map((o) => (
            <option key={o.label} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-w-[140px] flex-col gap-1 text-sm font-medium text-slate-700">
        Priority
        <select
          value={filters.priority}
          onChange={(e) =>
            onChange({
              priority: e.target.value as TaskPriority | "",
            })
          }
          disabled={disabled}
          className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
        >
          {priorityOptions.map((o) => (
            <option key={o.label} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-w-[140px] flex-col gap-1 text-sm font-medium text-slate-700">
        Sort by
        <select
          value={filters.sortBy}
          onChange={(e) =>
            onChange({
              sortBy: e.target.value as TaskListFilters["sortBy"],
            })
          }
          disabled={disabled}
          className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
        >
          {sortOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-w-[120px] flex-col gap-1 text-sm font-medium text-slate-700">
        Order
        <select
          value={filters.order}
          onChange={(e) =>
            onChange({
              order: e.target.value as TaskListFilters["order"],
            })
          }
          disabled={disabled}
          className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100"
        >
          <option value="desc">Newest first</option>
          <option value="asc">Oldest first</option>
        </select>
      </label>
    </div>
  );
}
