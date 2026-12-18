import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Download, ShieldAlert, ThumbsUp, Truck, Wrench, X } from "lucide-react";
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

const badgeMap: Record<string, string> = {
  working: "border-[var(--ok)]/40 bg-[var(--ok)]/10 text-[var(--ok)]",
  in_repair: "border-[var(--warn)]/40 bg-[var(--warn)]/10 text-[var(--warn)]",
  at_vendor: "border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]",
  retired: "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]",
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
  const [busy, setBusy] = useState(false);

  const isStaff = user && (user.role === "assistant" || user.role === "admin");
  const activeIssue = pc?.active_issue ?? null;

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
            className="fixed inset-0 bg-black/55 z-40"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-0 right-0 h-full w-full max-w-md bg-[var(--surface)] border-l border-[var(--border)] z-50 flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="p-4 border-b border-[var(--border)] flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-mono text-base font-semibold">{pc.asset_code}</h2>
                  <span className={`font-mono text-xs px-2 py-0.5 rounded border ${badgeMap[pc.status]}`}>
                    {pc.status.replace("_", " ")}
                  </span>
                </div>
                <p className="text-xs text-[var(--muted)] mt-0.5">
                  {pc.row_label} • Seat {pc.seat_no} • {pc.faults_30d} faults (30d)
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--fg)] text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Vendor / Repeat Banner */}
              {activeIssue?.status === "at_vendor" && (
                <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3.5 text-xs space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" /> Out for Vendor Maintenance ({activeIssue.days_at_vendor ?? 0} days)
                  </div>
                  <div className="text-[var(--muted)]">
                    Vendor: <span className="text-[var(--fg)] font-medium">{activeIssue.vendor_name}</span> • Gate Pass:{" "}
                    <span className="font-mono text-[var(--fg)]">{activeIssue.gate_pass_no}</span>
                  </div>
                  {activeIssue.expected_return_date && (
                    <div className="text-[var(--muted)]">Expected return: {activeIssue.expected_return_date}</div>
                  )}
                </div>
              )}

              {pc.repeat_alert && (
                <div className="rounded-xl border border-[var(--warn)]/40 bg-[var(--warn)]/10 p-3.5 text-xs flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-[var(--warn)] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Repeat Hardware Fault ({pc.faults_30d}x in 30 days)</div>
                    <div className="text-[var(--muted)] mt-0.5">
                      Flagged for HOD review — consider replacing SMPS/board or retiring unit.
                    </div>
                  </div>
                </div>
              )}

              {/* Active Issue or Report CTA */}
              {activeIssue ? (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs text-[var(--muted)]">
                        TICKET #{activeIssue.id} • {activeIssue.category}
                      </span>
                      <h3 className="text-sm font-semibold mt-0.5">{activeIssue.title}</h3>
                    </div>
                    <span className="font-mono text-xs px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--surface)]">
                      {activeIssue.affected_count} affected
                    </span>
                  </div>
                  <p className="text-xs text-[var(--muted)]">{activeIssue.description}</p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction(() => onUpvote(activeIssue.id))}
                      className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--fg)] text-xs font-medium flex items-center gap-1.5"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" /> +1 Same Issue
                    </button>

                    {isStaff ? (
                      <>
                        {activeIssue.status !== "in_progress" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(() =>
                                onUpdateStatus(activeIssue.id, {
                                  status: "in_progress",
                                  note: "Picked up for lab bench inspection.",
                                })
                              )
                            }
                            className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--fg)] text-xs font-medium flex items-center gap-1.5"
                          >
                            <Wrench className="w-3.5 h-3.5" /> In Lab Repair
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setActionMode(actionMode === "vendor" ? "none" : "vendor")}
                          className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--fg)] text-xs font-medium flex items-center gap-1.5"
                        >
                          <Truck className="w-3.5 h-3.5" /> Send to Vendor
                        </button>

                        <button
                          type="button"
                          onClick={() => setActionMode(actionMode === "resolve" ? "none" : "resolve")}
                          className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mark Fixed
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={onRequireLogin}
                        className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs text-[var(--muted)] hover:text-[var(--fg)]"
                      >
                        Staff login to update status
                      </button>
                    )}
                  </div>

                  {/* Vendor Handoff Form */}
                  {actionMode === "vendor" && isStaff && (
                    <div className="pt-3 border-t border-[var(--border)] space-y-2.5 text-xs">
                      <div className="font-semibold">Vendor Gate Pass Details</div>
                      <input
                        value={vendorName}
                        onChange={(e) => setVendorName(e.target.value)}
                        placeholder="Vendor name (e.g., Shakti IT Care)"
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={gatePass}
                          onChange={(e) => setGatePass(e.target.value)}
                          placeholder="Gate pass no."
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 font-mono"
                        />
                        <input
                          type="date"
                          value={expectedReturn}
                          onChange={(e) => setExpectedReturn(e.target.value)}
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2"
                        />
                      </div>
                      <input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Diagnostics note"
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2"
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
                        className="w-full py-2 rounded-lg bg-[var(--danger)] text-white font-semibold"
                      >
                        Confirm Vendor Handoff
                      </button>
                    </div>
                  )}

                  {/* Resolve Form */}
                  {actionMode === "resolve" && isStaff && (
                    <div className="pt-3 border-t border-[var(--border)] space-y-2.5 text-xs">
                      <div className="font-semibold">Close Ticket &amp; Record Parts</div>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="number"
                          min={0}
                          value={partsCost}
                          onChange={(e) => setPartsCost(e.target.value)}
                          placeholder="Cost (INR)"
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 font-mono"
                        />
                        <input
                          value={partsNote}
                          onChange={(e) => setPartsNote(e.target.value)}
                          placeholder="Parts replaced (e.g., 450W SMPS)"
                          className="col-span-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2"
                        />
                      </div>
                      <input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Resolution summary"
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2"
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
                        className="w-full py-2 rounded-lg bg-[var(--ok)] text-black font-semibold"
                      >
                        Mark PC Working &amp; Close
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 flex items-center justify-between gap-3">
                  <div className="text-xs">
                    <div className="font-semibold">No open ticket</div>
                    <div className="text-[var(--muted)]">This seat is currently ready for classes.</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenReportForPc(pc.asset_code)}
                    className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold shrink-0"
                  >
                    Report Fault
                  </button>
                </div>
              )}

              {/* Printable QR Sticker from Python backend */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 flex items-center gap-4">
                <div className="relative w-24 h-24 rounded-lg border border-[var(--border)] bg-white p-1.5 shrink-0 overflow-hidden">
                  <img
                    src={api.qrImageUrl(pc.asset_code)}
                    alt={`QR for ${pc.asset_code}`}
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute left-1 right-1 top-1 h-0.5 bg-[var(--accent)] qr-scan-beam" />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <div className="text-xs font-semibold">Monitor QR Sticker</div>
                  <p className="text-xs text-[var(--muted)] font-mono truncate">/?report={pc.asset_code}</p>
                  <a
                    href={api.qrImageUrl(pc.asset_code)}
                    download={`${pc.asset_code}-qr.png`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--fg)] text-xs font-medium"
                  >
                    <Download className="w-3 h-3" /> Download PNG
                  </a>
                </div>
              </div>

              {/* Unified Maintenance Timeline */}
              <div className="space-y-2.5">
                <div className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
                  Maintenance Timeline
                </div>
                {pc.recent_events.length === 0 ? (
                  <p className="text-xs text-[var(--muted)]">No fault history recorded on this PC yet.</p>
                ) : (
                  <div className="border-l border-[var(--border)] ml-2 pl-4 space-y-3">
                    {pc.recent_events.map((ev) => (
                      <div key={ev.id} className="relative">
                        <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[var(--border)] border-2 border-[var(--surface)]" />
                        <div className="font-mono text-xs text-[var(--muted)]">
                          {new Date(ev.created_at).toLocaleString()} • {ev.actor_name}
                        </div>
                        <div className="text-xs mt-0.5">{ev.message}</div>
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
