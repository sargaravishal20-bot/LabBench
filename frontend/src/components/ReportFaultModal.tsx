import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Keyboard, MonitorOff, Wifi, Wrench, X } from "lucide-react";
import type { ComputerBoard, IssueCategory } from "../types";

interface ReportFaultModalProps {
  open: boolean;
  initialAssetCode?: string;
  computers: ComputerBoard[];
  onClose: () => void;
  onSubmit: (payload: {
    asset_code: string;
    category: IssueCategory;
    title: string;
    description: string;
    reported_by: string;
    confirm_duplicate?: boolean;
  }) => Promise<void>;
  onUpvoteExisting: (issueId: number, actor: string) => Promise<void>;
}

const categories: Array<{ id: IssueCategory; label: string; icon: typeof Wrench }> = [
  { id: "Hardware / Power", label: "Power / Hardware", icon: Wrench },
  { id: "Network / LAN", label: "No Internet / LAN", icon: Wifi },
  { id: "OS / Software", label: "Software / Boot", icon: MonitorOff },
  { id: "Keyboard / Mouse", label: "Keyboard / Mouse", icon: Keyboard },
];

export function ReportFaultModal({
  open,
  initialAssetCode,
  computers,
  onClose,
  onSubmit,
  onUpvoteExisting,
}: ReportFaultModalProps) {
  const [assetCode, setAssetCode] = useState(initialAssetCode || "");
  const [category, setCategory] = useState<IssueCategory>("Hardware / Power");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reportedBy, setReportedBy] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setAssetCode(initialAssetCode || computers[0]?.asset_code || "");
    }
  }, [open, initialAssetCode, computers]);

  const selectedPc = computers.find((c) => c.asset_code === assetCode);
  const existingOpen = selectedPc?.active_issue ?? null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!assetCode || !title.trim() || !reportedBy.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        asset_code: assetCode,
        category,
        title: title.trim(),
        description: description.trim() || title.trim(),
        reported_by: reportedBy.trim(),
        confirm_duplicate: Boolean(existingOpen),
      });
      setTitle("");
      setDescription("");
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Report a Broken PC</h2>
                <p className="text-xs text-[var(--muted)]">
                  Takes 10 seconds — no signup needed
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl border border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block font-semibold mb-1.5">1. Which PC?</label>
                <select
                  value={assetCode}
                  onChange={(e) => setAssetCode(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 font-mono text-sm"
                >
                  {computers.map((pc) => (
                    <option key={pc.id} value={pc.asset_code}>
                      {pc.asset_code} — {pc.status === "working" ? "Working" : pc.status === "at_vendor" ? "Sent Outside" : "Under Repair"}
                    </option>
                  ))}
                </select>
              </div>

              {existingOpen && (
                <div className="rounded-xl border border-[var(--warn-border)] bg-[var(--warn-soft)] p-3.5 space-y-2 text-xs">
                  <div className="font-bold flex items-center gap-1.5 text-sm">
                    <AlertCircle className="w-4 h-4 text-[var(--warn)]" />
                    Already reported on {assetCode}
                  </div>
                  <p className="text-[var(--muted)]">
                    &ldquo;{existingOpen.title}&rdquo; ({existingOpen.affected_count} students reported). Just tap
                    confirm below instead of making a duplicate ticket:
                  </p>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={async () => {
                      setSubmitting(true);
                      try {
                        await onUpvoteExisting(existingOpen.id, reportedBy.trim() || "Student (+1)");
                        onClose();
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="w-full py-2 rounded-xl bg-[var(--warn)] text-white font-semibold"
                  >
                    +1 I have this same issue
                  </button>
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1.5">2. What&apos;s the problem?</label>
                <div className="grid grid-cols-2 gap-2">
                  {categories.map((cat) => {
                    const Icon = cat.icon;
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`px-3 py-2.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 transition-colors ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]"
                            : "border-[var(--border)] bg-[var(--surface-muted)]"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1.5">3. Your Name / Roll No.</label>
                <input
                  required
                  value={reportedBy}
                  onChange={(e) => setReportedBy(e.target.value)}
                  placeholder="e.g. 23CSE047 — Aarav"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1.5">4. Short problem title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Monitor shows No Signal"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1.5">
                  Extra details <span className="font-normal text-[var(--muted)]">(optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Anything helpful for the lab assistant"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-[var(--border)] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs sm:text-sm font-semibold hover:opacity-90"
                >
                  {existingOpen ? "Submit Separate Issue" : "Submit Report"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
