import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  QrCode,
  ThumbsUp,
  Truck,
  Wrench,
  X,
} from "lucide-react";
import { api } from "../api/client";
import type { ComputerBoard, IssueStatus, User } from "../types";

interface PcInspectorDrawerProps {
  pc: ComputerBoard | null;
  user: User | null;
  onClose: () => void;
  onUpvote: (issueId: number) => Promise<void>;
  onUpdateStatus: (
    issueId: number,
    payload: {
      status: IssueStatus;
      note?: string;
      vendor_name?: string;
      gate_pass_no?: string;
      expected_return_date?: string;
      parts_cost?: number;
      parts_note?: string;
    }
  ) => Promise<void>;
  onOpenReportForPc: (assetCode: string) => void;
  onRequireLogin: () => void;
}

const statusLabels: Record<string, { label: string; style: string }> = {
  working: {
    label: "Working",
    style: "border-[var(--ok-border)] bg-[var(--ok-soft)] text-[var(--ok)]",
  },
  in_repair: {
    label: "Under Repair",
    style: "border-[var(--warn-border)] bg-[var(--warn-soft)] text-[var(--warn)]",
  },
  at_vendor: {
    label: "Sent Outside",
    style: "border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]",
  },
  retired: {
    label: "Retired",
    style: "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]",
  },
};

export function PcInspectorDrawer({
  pc,
  user,
  onClose,
  onUpvote,
  onUpdateStatus,
  onOpenReportForPc,
  onRequireLogin,
}: PcInspectorDrawerProps) {
  const [actionMode, setActionMode] = useState<"none" | "vendor" | "resolve">("none");
  const [vendorName, setVendorName] = useState("Shakti IT Care");
  const [gatePass, setGatePass] = useState("GP-2026-130");
  const [expectedReturn, setExpectedReturn] = useState("");
  const [note, setNote] = useState("");
  const [partsCost, setPartsCost] = useState("0");
  const [partsNote, setPartsNote] = useState("");
  const [showQr, setShowQr] = useState(false);
  const [busy, setBusy] = useState(false);

  const isStaff = user && (user.role === "assistant" || user.role === "admin");
  const activeIssue = pc?.active_issue ?? null;
  const st = pc ? statusLabels[pc.status] ?? statusLabels.working : statusLabels.working;

  async function runAction(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
      setActionMode("none");
      setNote("");
      setPartsCost("0");
      setPartsNote("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AnimatePresence>
      {pc && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 z-40"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-0 right-0 h-full w-full max-w-md bg-[var(--surface)] border-l border-[var(--border)] z-50 flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-[var(--border)] flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="font-mono text-lg font-bold">{pc.asset_code}</h2>
                  <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${st.style}`}>
                    {st.label}
                  </span>
                </div>
                <p className="text-xs text-[var(--muted)] mt-1">
                  {pc.row_label} • Seat {pc.seat_no}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl border border-[var(--border)] hover:border-[var(--fg)] text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* Vendor Details if Sent Outside */}
              {activeIssue?.status === "at_vendor" && (
                <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-soft)] p-3.5 text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-sm">
                    <Truck className="w-4 h-4" /> Sent Outside for Repair ({activeIssue.days_at_vendor ?? 0} days ago)
                  </div>
                  <div>
                    Service Center: <span className="font-semibold">{activeIssue.vendor_name}</span>
                  </div>
                  <div>
                    Gate Pass: <span className="font-mono font-semibold">{activeIssue.gate_pass_no}</span>
                    {activeIssue.expected_return_date && ` • Expected back: ${activeIssue.expected_return_date}`}
                  </div>
                </div>
              )}

              {/* Repeat Fault Banner */}
              {pc.repeat_alert && (
                <div className="rounded-xl border border-[var(--warn-border)] bg-[var(--warn-soft)] p-3.5 text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[var(--warn)] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Repeatedly breaking ({pc.faults_30d} times in 30 days)</div>
                    <div className="text-[var(--muted)] mt-0.5">
                      Recommended for HOD replacement review.
                    </div>
                  </div>
                </div>
              )}

              {/* Active Issue or Simple Report CTA */}
              {activeIssue ? (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-medium text-[var(--muted)]">
                        {activeIssue.category} • Ticket #{activeIssue.id}
                      </span>
                      <h3 className="text-sm sm:text-base font-bold mt-0.5">{activeIssue.title}</h3>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] shrink-0">
                      {activeIssue.affected_count} affected
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                    {activeIssue.description}
                  </p>

                  {/* Student Button */}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction(() => onUpvote(activeIssue.id))}
                    className="w-full py-2.5 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--fg)] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <ThumbsUp className="w-4 h-4" /> I have this problem too (+1)
                  </button>

                  {/* Staff Controls */}
                  {isStaff ? (
                    <div className="pt-2 border-t border-[var(--border)] space-y-2">
                      <div className="text-xs font-semibold text-[var(--muted)]">Update Status (Lab Staff)</div>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setActionMode(actionMode === "resolve" ? "none" : "resolve")}
                          className="py-2 px-2 rounded-xl bg-[var(--ok)] text-white text-xs font-semibold flex flex-col items-center gap-1 hover:opacity-90"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Mark Working
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runAction(() =>
                              onUpdateStatus(activeIssue.id, {
                                status: "in_progress",
                                note: "Checking PC on the lab bench.",
                              })
                            )
                          }
                          className="py-2 px-2 rounded-xl bg-[var(--warn)] text-white text-xs font-semibold flex flex-col items-center gap-1 hover:opacity-90"
                        >
                          <Wrench className="w-4 h-4" />
                          In Lab Repair
                        </button>
                        <button
                          type="button"
                          onClick={() => setActionMode(actionMode === "vendor" ? "none" : "vendor")}
                          className="py-2 px-2 rounded-xl bg-[var(--danger)] text-white text-xs font-semibold flex flex-col items-center gap-1 hover:opacity-90"
                        >
                          <Truck className="w-4 h-4" />
                          Sent Outside
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onRequireLogin}
                      className="w-full py-2 text-xs text-[var(--muted)] hover:text-[var(--fg)] underline"
                    >
                      Lab Assistant? Sign in to update PC status
                    </button>
                  )}

                  {/* Vendor Form */}
                  {actionMode === "vendor" && isStaff && (
                    <div className="pt-3 border-t border-[var(--border)] space-y-2.5 text-xs">
                      <div className="font-bold">Where was this PC sent?</div>
                      <input
                        value={vendorName}
                        onChange={(e) => setVendorName(e.target.value)}
                        placeholder="Service center name (e.g. Shakti IT Care)"
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={gatePass}
                          onChange={(e) => setGatePass(e.target.value)}
                          placeholder="Gate pass no."
                          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono"
                        />
                        <input
                          type="date"
                          value={expectedReturn}
                          onChange={(e) => setExpectedReturn(e.target.value)}
                          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                        />
                      </div>
                      <input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Optional note (e.g. SMPS voltage issue)"
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                      />
                      <button
                        type="button"
                        disabled={busy || !vendorName.trim() || !gatePass.trim()}
                        onClick={() =>
                          runAction(() =>
                            onUpdateStatus(activeIssue.id, {
                              status: "at_vendor",
                              vendor_name: vendorName,
                              gate_pass_no: gatePass,
                              expected_return_date: expectedReturn || undefined,
                              note,
                            })
                          )
                        }
                        className="w-full py-2.5 rounded-xl bg-[var(--danger)] text-white font-semibold"
                      >
                        Save Vendor Handoff
                      </button>
                    </div>
                  )}

                  {/* Resolve Form */}
                  {actionMode === "resolve" && isStaff && (
                    <div className="pt-3 border-t border-[var(--border)] space-y-2.5 text-xs">
                      <div className="font-bold">Mark PC as Working</div>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="number"
                          min={0}
                          value={partsCost}
                          onChange={(e) => setPartsCost(e.target.value)}
                          placeholder="Cost ₹"
                          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono"
                        />
                        <input
                          value={partsNote}
                          onChange={(e) => setPartsNote(e.target.value)}
                          placeholder="Part replaced (optional)"
                          className="col-span-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                        />
                      </div>
                      <input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="What fixed it? (optional)"
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(() =>
                            onUpdateStatus(activeIssue.id, {
                              status: "resolved",
                              parts_cost: Number(partsCost) || 0,
                              parts_note: partsNote || undefined,
                              note,
                            })
                          )
                        }
                        className="w-full py-2.5 rounded-xl bg-[var(--ok)] text-white font-semibold"
                      >
                        Confirm Working &amp; Close Ticket
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-[var(--ok-border)] bg-[var(--ok-soft)] p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold">This PC is Working</div>
                    <div className="text-xs text-[var(--muted)]">Found a problem? Report it right here.</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenReportForPc(pc.asset_code)}
                    className="px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold shrink-0"
                  >
                    Report Issue
                  </button>
                </div>
              )}

              {/* Compact Collapsible QR Sticker */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <QrCode className="w-4 h-4 text-[var(--accent)]" />
                    Desk QR Sticker
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowQr((v) => !v)}
                    className="text-xs font-semibold text-[var(--accent)]"
                  >
                    {showQr ? "Hide QR" : "Show / Print QR"}
                  </button>
                </div>

                {showQr && (
                  <div className="flex items-center gap-4 pt-2 border-t border-[var(--border)]">
                    <div className="relative w-24 h-24 rounded-xl border border-[var(--border)] bg-white p-1.5 shrink-0 overflow-hidden">
                      <img
                        src={api.qrImageUrl(pc.asset_code)}
                        alt={`QR for ${pc.asset_code}`}
                        className="w-full h-full object-contain"
                      />
                      <div className="absolute left-1 right-1 top-1 h-0.5 bg-[var(--accent)] qr-scan-beam" />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-xs text-[var(--muted)]">
                        Paste this sticker on {pc.asset_code}. Students scan it to open the fault form directly.
                      </p>
                      <a
                        href={api.qrImageUrl(pc.asset_code)}
                        download={`${pc.asset_code}-qr.png`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--fg)] text-xs font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" /> Download PNG
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* Clean Activity History */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  Recent History
                </div>
                {pc.recent_events.length === 0 ? (
                  <p className="text-xs text-[var(--muted)]">No repair logs recorded on this PC yet.</p>
                ) : (
                  <div className="border-l-2 border-[var(--border)] ml-2 pl-4 space-y-3">
                    {pc.recent_events.map((ev) => (
                      <div key={ev.id} className="relative">
                        <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[var(--accent)] border-2 border-[var(--surface)]" />
                        <div className="text-xs text-[var(--muted)]">
                          <span className="font-semibold text-[var(--fg)]">{ev.actor_name}</span> •{" "}
                          {new Date(ev.created_at).toLocaleDateString(undefined, {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                        <div className="text-xs sm:text-sm mt-0.5">{ev.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
