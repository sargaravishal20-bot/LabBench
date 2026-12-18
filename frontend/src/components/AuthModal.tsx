import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { KeyRound, X } from "lucide-react";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
}

const demoAccounts = [
  { label: "Lab Assistant", email: "assistant@college.edu", pass: "staff123" },
  { label: "Admin (HOD)", email: "hod@college.edu", pass: "admin123" },
  { label: "Student", email: "student@college.edu", pass: "student123" },
];

export function AuthModal({ open, onClose, onLogin }: AuthModalProps) {
  const [email, setEmail] = useState("assistant@college.edu");
  const [password, setPassword] = useState("staff123");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await onLogin(email, password);
      onClose();
    } finally {
      setLoading(false);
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
            className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-semibold flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4" /> Staff Sign-In
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Required for status updates, vendor gate passes, and PDF/Excel export
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Role Switcher for Demo/Viva */}
            <div className="space-y-1.5">
              <div className="font-mono text-xs text-[var(--muted)]">Quick Demo Credentials</div>
              <div className="grid grid-cols-3 gap-1.5">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                    }}
                    className="px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--fg)] text-xs font-medium"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--muted)] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-[var(--muted)] mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold hover:opacity-90"
              >
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
