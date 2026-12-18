import { motion } from "framer-motion";
import { AlertTriangle, FileSpreadsheet, FileText } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ReportSummary, User } from "../types";

interface DashboardViewProps {
  summary: ReportSummary | undefined;
  user: User | null;
  onDownload: (kind: "xlsx" | "pdf") => void;
  onRequireLogin: () => void;
}

export function DashboardView({ summary, user, onDownload, onRequireLogin }: DashboardViewProps) {
  if (!summary) {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-xs font-mono text-[var(--muted)]">
        Loading HOD report metrics...
      </div>
    );
  }

  const isStaff = user && (user.role === "assistant" || user.role === "admin");

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="space-y-4"
    >
      {/* Top KPI Cards + Export Controls */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Department Lab Summary</h2>
          <p className="text-xs text-[var(--muted)]">
            Aggregated uptime, component breakdown, and repeat-fault replacement candidates
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isStaff ? (
            <>
              <button
                type="button"
                onClick={() => onDownload("xlsx")}
                className="px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--fg)] text-xs font-medium flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> Export Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => onDownload("pdf")}
                className="px-3 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" /> Export PDF Report
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onRequireLogin}
              className="px-3 py-2 rounded-lg border border-[var(--border)] text-xs font-medium hover:border-[var(--fg)]"
            >
              Sign in as HOD / Assistant to export PDF &amp; Excel
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Total Lab PCs", value: summary.total_pcs, sub: `${summary.working_pcs} working right now` },
          { label: "At External Vendor", value: summary.at_vendor_pcs, sub: `${summary.in_repair_pcs} in lab repair` },
          { label: "Avg Fix Time", value: `${summary.avg_resolution_hours}h`, sub: `${summary.open_tickets} active tickets` },
          { label: "Parts Spend (30d)", value: `₹${summary.total_parts_cost_30d}`, sub: `${summary.repeat_offenders.length} PCs flagged` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-1">
            <div className="text-xs text-[var(--muted)]">{kpi.label}</div>
            <div className="text-2xl font-mono font-semibold tabular-nums">{kpi.value}</div>
            <div className="text-xs font-mono text-[var(--muted)]">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
          <h3 className="text-sm font-semibold">Lab-wise Availability</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.labs}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="lab_name" tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--border)",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="working" name="Working" fill="var(--ok)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="in_repair" name="In Repair" fill="var(--warn)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="at_vendor" name="At Vendor" fill="var(--danger)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
          <h3 className="text-sm font-semibold">Faults by Component Category</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.by_category} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis type="number" tick={{ fontSize: 11, fill: "var(--muted)" }} allowDecimals={false} />
                <YAxis type="category" dataKey="category" width={125} tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--border)",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" name="Tickets" fill="var(--accent)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Repeat Offenders Table */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--danger)]" />
          <h3 className="text-sm font-semibold">Replacement Candidates (3+ Faults in 30 Days)</h3>
        </div>

        {summary.repeat_offenders.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">No repeat-offender hardware in the last 30 days.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] text-[var(--muted)] font-mono">
                <tr>
                  <th className="py-2 pr-3">Asset Code</th>
                  <th className="py-2 pr-3">Lab</th>
                  <th className="py-2 pr-3">Faults (30d)</th>
                  <th className="py-2 pr-3">Parts Cost</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Recommendation</th>
                </tr>
              </thead>
              <tbody>
                {summary.repeat_offenders.map((row) => (
                  <tr key={row.asset_code} className="border-b border-[var(--border)]/60">
                    <td className="py-2.5 pr-3 font-mono font-semibold">{row.asset_code}</td>
                    <td className="py-2.5 pr-3">{row.lab_name}</td>
                    <td className="py-2.5 pr-3 font-mono text-[var(--danger)]">{row.faults_30d}x</td>
                    <td className="py-2.5 pr-3 font-mono">₹{row.total_parts_cost}</td>
                    <td className="py-2.5 pr-3 font-mono">{row.current_status.replace("_", " ")}</td>
                    <td className="py-2.5 text-[var(--muted)]">{row.recommendation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}
