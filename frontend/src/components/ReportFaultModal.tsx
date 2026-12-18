import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, X } from "lucide-react";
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

const categories: IssueCategory[] = [
  "Hardware / Power",
  "Network / LAN",
  "OS / Software",
  "Keyboard / Mouse",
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
  const [reportedBy, setReportedBy] = useState("23CSE047 — Aarav");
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
    if (!assetCode || !title.trim() || !description.trim() || !reportedBy.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        asset_code: assetCode,
        category,
        title: title.trim(),
        description: description.trim(),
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
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">Report Lab Fault</h2>
                <p className="text-xs text-[var(--muted)]">
                  2-tap student entry via QR sticker — no password required
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[var(--muted)] mb-1">PC Asset Code</label>
                <select
                  value={assetCode}
                  onChange={(e) => setAssetCode(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 font-mono"
                >
                  {computers.map((pc) => (
                    <option key={pc.id} value={pc.asset_code}>
                      {pc.asset_code} ({pc.status.replace("_", " ")})
                    </option>
                  ))}
                </select>
              </div>

              {existingOpen && (
                <div className="rounded-lg border border-[var(--warn)]/40 bg-[var(--warn)]/10 p-3 space-y-2">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-[var(--warn)]" />
                    Existing open ticket on {assetCode}
                  </div>
                  <p className="text-[var(--muted)]">
                    &ldquo;{existingOpen.title}&rdquo; ({existingOpen.affected_count} students affected). Save time by
                    confirming this ticket instead of creating a duplicate:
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
                    className="px-3 py-1.5 rounded-md bg-[var(--warn)] text-black font-semibold"
                  >
                    +1 Affecting me too (Skip duplicate)
                  </button>
                </div>
              )}

              <div>
                <label className="block text-[var(--muted)] mb-1">Problem Type</label>
                <div className="grid grid-cols-2 gap-2">
                  {categories.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`px-2.5 py-2 rounded-lg border text-left transition-colors ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)]/10 font-semibold"
                            : "border-[var(--border)] bg-[var(--surface-muted)]"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[var(--muted)] mb-1">Roll No. / Name</label>
                <input
                  required
                  value={reportedBy}
                  onChange={(e) => setReportedBy(e.target.value)}
                  placeholder="e.g., 23CSE047 — Aarav"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-[var(--muted)] mb-1">Short Summary</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Monitor says No Signal after power on"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-[var(--muted)] mb-1">Details</label>
                <textarea
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what happens when you boot or plug in"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-2 rounded-lg border border-[var(--border)] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold hover:opacity-90"
                >
                  {existingOpen ? "Log Separate Issue" : "Submit Ticket"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
