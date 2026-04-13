import { useEffect, useState } from "react";
import { LlmApiService, getLlmErrorMessage } from "../api/llmApi";

interface WorkloadSummaryModalProps {
  open: boolean;
  onClose: () => void;
}

export function WorkloadSummaryModal({
  open,
  onClose,
}: WorkloadSummaryModalProps) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setText("");
      setError(null);
      setLoading(false);
      return;
    }

    setText("");
    setError(null);
    setLoading(true);

    void LlmApiService.streamWorkloadSummary({
      onChunk: (chunk) => {
        setLoading(false);
        setText((prev) => prev + chunk);
      },
      onDone: () => {
        setLoading(false);
      },
      onError: (msg) => {
        setLoading(false);
        setError(msg);
      },
    }).catch((e: unknown) => {
      setLoading(false);
      setError(getLlmErrorMessage(e));
    });
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workload-title"
    >
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <h2
          id="workload-title"
          className="text-lg font-semibold text-slate-900"
        >
          Workload summary
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          AI-generated overview of your tasks (3–5 sentences).
        </p>

        <div className="mt-4 min-h-[120px]">
          {error ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          ) : loading && !text ? (
            <div className="space-y-2" aria-busy="true">
              <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
              <div className="h-3 w-[92%] animate-pulse rounded bg-slate-200" />
              <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
              <div className="h-3 w-4/5 animate-pulse rounded bg-slate-200" />
            </div>
          ) : (
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
              {text || (loading ? "" : "No summary returned.")}
            </p>
          )}
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
