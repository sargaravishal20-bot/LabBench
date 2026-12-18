import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Cpu, Monitor, Wrench } from "lucide-react";
import type { ComputerBoard, Lab, LabBoard } from "../types";

interface LabFloorPlanProps {
  labs: Lab[];
  selectedLabId: number | null;
  onSelectLab: (labId: number) => void;
  board: LabBoard | undefined;
  isLoading: boolean;
  onSelectPc: (pc: ComputerBoard) => void;
}

type StatusFilter = "all" | "working" | "in_repair" | "at_vendor" | "repeat";

const statusStyle: Record<string, { label: string; dotClass: string }> = {
  working: { label: "Working", dotClass: "bg-[var(--ok)]" },
  in_repair: { label: "In Repair", dotClass: "bg-[var(--warn)] led-pulse" },
  at_vendor: { label: "At Vendor", dotClass: "bg-[var(--danger)] led-pulse" },
  retired: { label: "Retired", dotClass: "bg-[var(--muted)]" },
};

export function LabFloorPlan({
  labs,
  selectedLabId,
  onSelectLab,
  board,
  isLoading,
  onSelectPc,
}: LabFloorPlanProps) {
  const [filter, setFilter] = useState<StatusFilter>("all");

  const rows = useMemo(() => {
    if (!board) return [];
    const grouped = new Map<string, ComputerBoard[]>();
    for (const pc of board.computers) {
      const matches =
        filter === "all" ||
        (filter === "repeat" ? pc.repeat_alert : pc.status === filter);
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
      {/* Lab Switcher & Counters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
              Lab Room
            </span>
            {board && (
              <span className="font-mono text-xs text-[var(--muted)] truncate">
                {board.lab.software_profile}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {labs.map((lab) => {
              const active = lab.id === selectedLabId;
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => onSelectLab(lab.id)}
                  className={`relative px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                      : "bg-[var(--surface-muted)] text-[var(--fg)] border-[var(--border)] hover:border-[var(--fg)]"
                  }`}
                >
                  {lab.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 flex flex-col justify-between">
            <span className="text-xs text-[var(--muted)]">Working</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-mono font-semibold tabular-nums">
                {board?.counts.working ?? 0}
              </span>
              <span className="w-2 h-2 rounded-full bg-[var(--ok)]" />
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 flex flex-col justify-between">
            <span className="text-xs text-[var(--muted)]">In Repair</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-mono font-semibold tabular-nums">
                {board?.counts.in_repair ?? 0}
              </span>
              <span className="w-2 h-2 rounded-full bg-[var(--warn)] led-pulse" />
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 flex flex-col justify-between">
            <span className="text-xs text-[var(--muted)]">At Vendor</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-mono font-semibold tabular-nums">
                {board?.counts.at_vendor ?? 0}
              </span>
              <span className="w-2 h-2 rounded-full bg-[var(--danger)] led-pulse" />
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: "All Seats" },
            { id: "working", label: "Working" },
            { id: "in_repair", label: "In Repair" },
            { id: "at_vendor", label: "At Vendor" },
            { id: "repeat", label: "3+ Repeat Faults" },
          ].map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id as StatusFilter)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                  active
                    ? "border-[var(--fg)] bg-[var(--surface-muted)] text-[var(--fg)]"
                    : "border-transparent text-[var(--muted)] hover:text-[var(--fg)]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4 text-xs text-[var(--muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--ok)]" /> Working
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--warn)]" /> In Repair
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--danger)]" /> At Vendor
          </span>
        </div>
      </div>

      {/* Physical Bench Floorplan */}
      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-5">
        {board && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs px-2 py-1 rounded bg-[var(--surface-muted)] border border-[var(--border)]">
                PROJECTOR / INSTRUCTOR DESK
              </span>
              <span className="text-xs text-[var(--muted)] flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5" /> {board.lab.hardware_specs}
              </span>
            </div>
            <span className="text-xs font-mono text-[var(--muted)]">
              {board.lab.block} • Incharge: {board.lab.incharge_name}
            </span>
          </div>
        )}

        {isLoading ? (
          <div className="py-12 text-center text-xs text-[var(--muted)] font-mono">
            Loading bench layout...
          </div>
        ) : rows.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--muted)]">
            No PCs match this filter in {board?.lab.name ?? "this lab"}.
          </div>
        ) : (
          <div className="space-y-5">
            {rows.map(([rowLabel, pcs], rIdx) => (
              <div key={rowLabel} className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono text-[var(--muted)]">
                  <span>{rowLabel}</span>
                  <span>{pcs.length} seats</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {pcs.map((pc, idx) => {
                    const st = statusStyle[pc.status] ?? statusStyle.working;
                    const activeIssue = pc.active_issue;
                    const summary =
                      pc.status === "at_vendor" && activeIssue
                        ? `${activeIssue.vendor_name ?? "Vendor"} • ${activeIssue.days_at_vendor ?? 0}d out`
                        : activeIssue
                        ? activeIssue.title
                        : "Running normal";

                    return (
                      <motion.button
                        key={pc.id}
                        type="button"
                        onClick={() => onSelectPc(pc)}
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{
                          duration: 0.24,
                          delay: Math.min((rIdx * 4 + idx) * 0.03, 0.35),
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.985 }}
                        className="text-left rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 hover:border-[var(--fg)] transition-colors flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${st.dotClass}`} />
                            <span className="font-mono text-sm font-semibold truncate">
                              {pc.asset_code}
                            </span>
                          </div>
                          {pc.repeat_alert ? (
                            <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--danger)]/15 text-[var(--danger)] border border-[var(--danger)]/30">
                              {pc.faults_30d}x
                            </span>
                          ) : (
                            <Monitor className="w-3.5 h-3.5 text-[var(--muted)] shrink-0" />
                          )}
                        </div>

                        <div className="space-y-1">
                          <div className="text-xs font-medium line-clamp-1">{summary}</div>
                          <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                            <span>{st.label}</span>
                            {activeIssue ? (
                              <span className="font-mono">
                                {activeIssue.affected_count} {activeIssue.affected_count === 1 ? "report" : "reports"}
                              </span>
                            ) : (
                              <span className="font-mono">Seat {pc.seat_no}</span>
                            )}
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Repeat Fault Alert Strip */}
      {repeatPcs.map((pc) => (
        <div
          key={pc.id}
          className="rounded-xl border border-[var(--danger)]/35 bg-[var(--surface)] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-medium bg-[var(--danger)]/15 text-[var(--danger)]">
                <AlertTriangle className="w-3 h-3" /> REPLACEMENT REVIEW
              </span>
              <span className="text-xs font-mono text-[var(--muted)]">
                {pc.faults_30d} faults in 30 days
              </span>
            </div>
            <p className="text-sm font-medium">
              {pc.asset_code} has broken {pc.faults_30d} times recently
              {pc.active_issue?.vendor_name
                ? ` — currently at ${pc.active_issue.vendor_name} (${pc.active_issue.days_at_vendor ?? 0} days).`
                : " — recommend hardware replacement audit."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectPc(pc)}
            className="px-3 py-2 rounded-lg border border-[var(--border)] hover:border-[var(--fg)] text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <Wrench className="w-3.5 h-3.5" /> Inspect History
          </button>
        </div>
      ))}
    </div>
  );
}
