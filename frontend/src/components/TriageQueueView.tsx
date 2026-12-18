import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Clock, Truck } from "lucide-react";
import type { IssueSummary } from "../types";

interface TriageQueueViewProps {
  issues: IssueSummary[];
  onInspectAsset: (assetCode: string) => void;
}

export function TriageQueueView({ issues, onInspectAsset }: TriageQueueViewProps) {
  const [filter, setFilter] = useState<"open_all" | "at_vendor" | "resolved">("open_all");

  const filtered = useMemo(() => {
    if (filter === "at_vendor") return issues.filter((i) => i.status === "at_vendor");
    if (filter === "resolved") return issues.filter((i) => i.status === "resolved");
    return issues.filter((i) => i.status !== "resolved");
  }, [issues, filter]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[var(--border)]">
        <div>
          <h2 className="text-base font-semibold">Live Triage Queue</h2>
          <p className="text-xs text-[var(--muted)]">
            Sorted by latest activity — replaces noisy email alerts for lab staff
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          {[
            { id: "open_all", label: "Open / Active" },
            { id: "at_vendor", label: "At Vendor" },
            { id: "resolved", label: "Resolved" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                filter === tab.id
                  ? "border-[var(--fg)] bg-[var(--surface-muted)]"
                  : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-10 text-center text-xs text-[var(--muted)]">
          No tickets in this queue.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((issue) => (
            <button
              key={issue.id}
              type="button"
              onClick={() => onInspectAsset(issue.asset_code)}
              className="w-full text-left rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--fg)] p-3.5 transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold">{issue.asset_code}</span>
                  <span className="text-xs text-[var(--muted)]">{issue.lab_name}</span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--surface)]">
                    {issue.category}
                  </span>
                  {issue.status === "at_vendor" && (
                    <span className="inline-flex items-center gap-1 font-mono text-xs px-2 py-0.5 rounded bg-[var(--danger)]/15 text-[var(--danger)]">
                      <Truck className="w-3 h-3" /> {issue.vendor_name} ({issue.days_at_vendor ?? 0}d)
                    </span>
                  )}
                </div>
                <div className="text-sm font-medium truncate">{issue.title}</div>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono text-[var(--muted)] shrink-0">
                <span>+{issue.affected_count} affected</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {issue.status.replace("_", " ")}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </motion.div>
  );
}
