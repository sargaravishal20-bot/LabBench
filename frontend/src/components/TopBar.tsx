import { motion } from "framer-motion";
import { BarChart3, LayoutGrid, ListChecks, LogIn, LogOut, Moon, Plus, QrCode, Sun } from "lucide-react";
import type { User } from "../types";

export type ActiveTab = "floor" | "triage" | "reports";

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  openCount: number;
  user: User | null;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenReport: () => void;
  onSimulateQr: () => void;
}

const tabs: Array<{ id: ActiveTab; label: string; icon: typeof LayoutGrid }> = [
  { id: "floor", label: "Lab Floor", icon: LayoutGrid },
  { id: "triage", label: "Triage Queue", icon: ListChecks },
  { id: "reports", label: "HOD Reports", icon: BarChart3 },
];

export function TopBar({
  activeTab,
  onTabChange,
  openCount,
  user,
  isDark,
  onToggleTheme,
  onOpenAuth,
  onLogout,
  onOpenReport,
  onSimulateQr,
}: TopBarProps) {
  return (
    <header className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 sm:p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] flex items-center justify-center font-mono text-xs font-bold tracking-tight">
            LB/01
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight">LabBench</h1>
              <span className="font-mono text-xs px-2 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
                Asset &amp; Fault Register
              </span>
            </div>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              Track lab seats, external vendor handoffs, and repeat hardware failures
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="lg:hidden p-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--fg)]"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      {/* Sliding Navigation Pill */}
      <nav className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`relative px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                active ? "text-[var(--accent-fg)]" : "text-[var(--muted)] hover:text-[var(--fg)]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="top-nav-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-md bg-[var(--accent)]"
                />
              )}
              <Icon className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">{tab.label}</span>
              {tab.id === "triage" && openCount > 0 && (
                <span
                  className={`relative z-10 font-mono text-[11px] px-1.5 py-0.2 rounded-full ${
                    active ? "bg-black/20 text-[var(--accent-fg)]" : "bg-[var(--surface)] text-[var(--fg)] border border-[var(--border)]"
                  }`}
                >
                  {openCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onSimulateQr}
          className="px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--fg)] text-xs font-medium flex items-center gap-1.5 transition-colors"
        >
          <QrCode className="w-3.5 h-3.5" />
          QR Scan Demo
        </button>

        <button
          type="button"
          onClick={onOpenReport}
          className="px-3 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition-opacity"
        >
          <Plus className="w-3.5 h-3.5" />
          Report Fault
        </button>

        {user ? (
          <div className="flex items-center gap-2 pl-1">
            <div className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs">
              <span className="font-medium">{user.name.split(" ")[0]}</span>
              <span className="font-mono text-[var(--muted)] ml-1.5 uppercase">{user.role}</span>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              className="p-2 rounded-lg border border-[var(--border)] hover:border-[var(--fg)] text-[var(--muted)] hover:text-[var(--fg)] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-3 py-2 rounded-lg border border-[var(--border)] hover:border-[var(--fg)] text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            Staff Login
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="hidden lg:inline-flex p-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--fg)] hover:border-[var(--fg)] transition-colors"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
