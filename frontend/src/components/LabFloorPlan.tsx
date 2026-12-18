import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, ChevronRight, Info, Plus, QrCode } from "lucide-react";
import type { ComputerBoard, Lab, LabBoard } from "../types";

interface LabFloorPlanProps {
  labs: Lab[];
  selectedLabId: number | null;
  onSelectLab: (labId: number) => void;
  board: LabBoard | undefined;
  isLoading: boolean;
  onSelectPc: (pc: ComputerBoard) => void;
  onOpenReport: () => void;
}

type StatusFilter = "all" | "working" | "in_repair" | "at_vendor" | "repeat";

const statusStyle: Record<
  string,
  { label: string; dotClass: string; cardStyle: string; pillStyle: string }
> = {
  working: {
    label: "Working",
    dotClass: "bg-[var(--ok)]",
    cardStyle: "bg-[var(--ok-soft)] border-[var(--ok-border)] hover:border-[var(--ok)]",
    pillStyle: "text-[var(--ok)] bg-[var(--surface)] border-[var(--ok-border)]",
  },
  in_repair: {
    label: "Under Repair",
    dotClass: "bg-[var(--warn)] led-pulse",
    cardStyle: "bg-[var(--warn-soft)] border-[var(--warn-border)] hover:border-[var(--warn)]",
    pillStyle: "text-[var(--warn)] bg-[var(--surface)] border-[var(--warn-border)]",
  },
  at_vendor: {
    label: "Sent Outside",
    dotClass: "bg-[var(--danger)] led-pulse",
    cardStyle: "bg-[var(--danger-soft)] border-[var(--danger-border)] hover:border-[var(--danger)]",
    pillStyle: "text-[var(--danger)] bg-[var(--surface)] border-[var(--danger-border)]",
  },
  retired: {
    label: "Retired",
    dotClass: "bg-[var(--muted)]",
    cardStyle: "bg-[var(--surface-muted)] border-[var(--border)]",
    pillStyle: "text-[var(--muted)] bg-[var(--surface)] border-[var(--border)]",
  },
};

export function LabFloorPlan({
  labs,
  selectedLabId,
  onSelectLab,
  board,
  isLoading,
  onSelectPc,
  onOpenReport,
}: LabFloorPlanProps) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [showSpecs, setShowSpecs] = useState(false);

  const rows = useMemo(() => {
    if (!board) return [];
    const grouped = new Map<string, ComputerBoard[]>();
    for (const pc of board.computers) {
      const matches =
        filter === "all" || (filter === "repeat" ? pc.repeat_alert : pc.status === filter);
      if (!matches) continue;
      const list = grouped.get(pc.row_label) ?? [];
      list.push(pc);
      grouped.set(pc.row_label, list);
    }
    return Array.from(grouped.entries());
  }, [board, filter]);

  const repeatPcs = useMemo(
    () => (board ? board.computers.filter((c) => c.repeat_alert) : []),
    [board]
  );

  return (
    <div className="space-y-4">
      {/* Friendly Hero Strip: 1 Clear Action for Students */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-base sm:text-lg font-bold tracking-tight">
            PC not working in the lab?
          </h2>
          <p className="text-xs sm:text-sm text-[var(--muted)]">
            Click any PC card below to check its status, or report a new problem in 10 seconds.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenReport}
          className="px-4 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity shadow-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          Report Broken PC
        </button>
      </div>

      {/* Lab Selector + Clickable Status Cards */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            {labs.map((lab) => {
              const active = lab.id === selectedLabId;
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => {
                    setFilter("all");
                    onSelectLab(lab.id);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap border transition-colors ${
                    active
                      ? "bg-[var(--fg)] text-[var(--bg)] border-[var(--fg)]"
                      : "bg-[var(--surface-muted)] text-[var(--fg)] border-[var(--border)] hover:border-[var(--fg)]"
                  }`}
                >
                  {lab.name}
                </button>
              );
            })}
          </div>

          {board && (
            <button
              type="button"
              onClick={() => setShowSpecs((s) => !s)}
              className="text-xs font-medium text-[var(--muted)] hover:text-[var(--fg)] inline-flex items-center gap-1 self-start sm:self-auto"
            >
              <Info className="w-3.5 h-3.5" />
              {showSpecs ? "Hide Lab Info" : "Lab Info & Software"}
            </button>
          )}
        </div>

        {showSpecs && board && (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs space-y-1">
            <div>
              <span className="font-semibold">Location:</span> {board.lab.block} •{" "}
              <span className="font-semibold">Incharge:</span> {board.lab.incharge_name}
            </div>
            <div>
              <span className="font-semibold">Hardware:</span> {board.lab.hardware_specs}
            </div>
            <div>
              <span className="font-semibold">Software:</span> {board.lab.software_profile}
            </div>
          </div>
        )}

        {/* Clickable Summary Cards (double as easy filters!) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            {
              id: "all" as const,
              label: "All PCs",
              count: board?.counts.total ?? 0,
              dot: "bg-[var(--fg)]",
            },
            {
              id: "working" as const,
              label: "Working",
              count: board?.counts.working ?? 0,
              dot: "bg-[var(--ok)]",
            },
            {
              id: "in_repair" as const,
              label: "Under Repair",
              count: board?.counts.in_repair ?? 0,
              dot: "bg-[var(--warn)] led-pulse",
            },
            {
              id: "at_vendor" as const,
              label: "Sent Outside",
              count: board?.counts.at_vendor ?? 0,
              dot: "bg-[var(--danger)] led-pulse",
            },
          ].map((stat) => {
            const active = filter === stat.id;
            return (
              <button
                key={stat.id}
                type="button"
                onClick={() => setFilter(stat.id)}
                className={`text-left rounded-xl border p-3 transition-all ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)]/10 ring-1 ring-[var(--accent)]"
                    : "border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--fg)]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--muted)]">{stat.label}</span>
                  <span className={`w-2.5 h-2.5 rounded-full ${stat.dot}`} />
                </div>
                <div className="text-2xl font-mono font-bold tabular-nums mt-1">{stat.count}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Physical Row Floor-Plan */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-sm space-y-5">
        {isLoading ? (
          <div className="py-12 text-center text-sm text-[var(--muted)]">Loading lab PCs...</div>
        ) : rows.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm text-[var(--muted)]">
              No PCs in this filter for {board?.lab.name ?? "this lab"}.
            </p>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="text-xs font-semibold text-[var(--accent)] underline"
            >
              Show all PCs
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {rows.map(([rowLabel, pcs], rIdx) => (
              <div key={rowLabel} className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--muted)]">
                  <span>{rowLabel}</span>
                  <span>{pcs.length} PCs</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {pcs.map((pc, idx) => {
                    const st = statusStyle[pc.status] ?? statusStyle.working;
                    const activeIssue = pc.active_issue;
                    const summary =
                      pc.status === "at_vendor" && activeIssue
                        ? `${activeIssue.vendor_name ?? "Service Center"} • ${activeIssue.days_at_vendor ?? 0}d out`
                        : activeIssue
                        ? activeIssue.title
                        : "Ready to use";

                    return (
                      <motion.button
                        key={pc.id}
                        type="button"
                        onClick={() => onSelectPc(pc)}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.22,
                          delay: Math.min((rIdx * 4 + idx) * 0.025, 0.3),
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.985 }}
                        className={`text-left rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 ${st.cardStyle}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-base font-bold tracking-tight">
                            {pc.asset_code}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full border ${st.pillStyle}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${st.dotClass}`} />
                            {st.label}
                          </span>
                        </div>

                        <div className="text-xs sm:text-sm font-medium line-clamp-2 min-h-[2.25rem]">
                          {summary}
                        </div>

                        <div className="flex items-center justify-between text-xs text-[var(--muted)] pt-1 border-t border-black/5 dark:border-white/5">
                          <span>
                            {activeIssue
                              ? `${activeIssue.affected_count} ${
                                  activeIssue.affected_count === 1 ? "student reported" : "students reported"
                                }`
                              : `Seat ${pc.seat_no}`}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-medium">
                            {pc.repeat_alert ? (
                              <span className="text-[var(--danger)] font-semibold">{pc.faults_30d}x fault</span>
                            ) : (
                              <>
                                Details <ChevronRight className="w-3.5 h-3.5" />
                              </>
                            )}
                          </span>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
          <span className="inline-flex items-center gap-1.5">
            <QrCode className="w-3.5 h-3.5" /> Tip: Click any PC to print its QR sticker or update repair status.
          </span>
          {board && (
            <span>
              {board.lab.block} • Incharge: {board.lab.incharge_name}
            </span>
          )}
        </div>
      </section>

      {/* Simple Repeat Fault Banner */}
      {repeatPcs.map((pc) => (
        <div
          key={pc.id}
          className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-soft)] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[var(--danger)] shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold">
                {pc.asset_code} has broken {pc.faults_30d} times in the last 30 days
              </div>
              <p className="text-xs sm:text-sm text-[var(--muted)]">
                {pc.active_issue?.vendor_name
                  ? `Currently at ${pc.active_issue.vendor_name} (${pc.active_issue.days_at_vendor ?? 0} days). Consider replacing this unit.`
                  : "Consider a hardware check or replacement."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectPc(pc)}
            className="px-3.5 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--fg)] text-xs font-semibold shrink-0"
          >
            View History
          </button>
        </div>
      ))}
    </div>
  );
}
