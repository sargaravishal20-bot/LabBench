import { motion } from "framer-motion";
import { BarChart3, ClipboardList, LogIn, LogOut, Monitor, Moon, Sun } from "lucide-react";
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
}

const tabs: Array<{ id: ActiveTab; label: string; icon: typeof Monitor }> = [
  { id: "floor", label: "Lab PCs", icon: Monitor },
  { id: "triage", label: "Open Issues", icon: ClipboardList },
  { id: "reports", label: "Reports", icon: BarChart3 },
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
}: TopBarProps) {
  return (
    <header className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 shadow-sm flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center shadow-sm shrink-0">
            <Monitor className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight leading-tight">LabBench</h1>
            <p className="text-xs text-[var(--muted)]">College Computer Lab Tracker</p>
          </div>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Simple 3-Tab Pill */}
      <nav className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`relative px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors ${
                active ? "text-[var(--accent-fg)]" : "text-[var(--muted)] hover:text-[var(--fg)]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="top-nav-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-[var(--accent)] shadow-sm"
                />
              )}
              <Icon className="w-4 h-4 relative z-10" />
              <span className="relative z-10">{tab.label}</span>
              {tab.id === "triage" && openCount > 0 && (
                <span
                  className={`relative z-10 font-mono text-xs px-1.5 py-0.5 rounded-full leading-none ${
                    active
                      ? "bg-white/25 text-[var(--accent-fg)]"
                      : "bg-[var(--surface)] text-[var(--fg)] border border-[var(--border)]"
                  }`}
                >
                  {openCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Staff Login & Theme */}
      <div className="flex items-center justify-between md:justify-end gap-2">
        {user ? (
          <div className="flex items-center gap-2">
            <div className="px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-xs">
              <span className="font-semibold">{user.name.split(" ")[0]}</span>
              <span className="text-[var(--muted)] ml-1.5 capitalize">({user.role})</span>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              className="px-3 py-2 rounded-xl border border-[var(--border)] hover:border-[var(--fg)] text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--fg)] text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            Staff Login
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="hidden md:inline-flex p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--fg)] transition-colors"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
