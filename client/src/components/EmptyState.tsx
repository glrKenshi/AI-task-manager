export function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 px-6 py-16 text-center">
      <p className="text-lg font-medium text-slate-700">{message}</p>
      <p className="mt-2 text-sm text-slate-500">
        Try adjusting filters or add a new task.
      </p>
    </div>
  );
}
