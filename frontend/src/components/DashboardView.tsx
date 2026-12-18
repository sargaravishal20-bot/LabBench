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
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">
        Loading department reports...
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
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold">Lab Health &amp; Monthly Reports</h2>
          <p className="text-xs sm:text-sm text-[var(--muted)]">
            Overview of working PCs, common issues, and machines needing replacement
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isStaff ? (
            <>
              <button
                type="button"
                onClick={() => onDownload("xlsx")}
                className="px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--fg)] text-xs font-semibold flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-4 h-4" /> Download Excel
              </button>
              <button
                type="button"
                onClick={() => onDownload("pdf")}
                className="px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4" /> Download PDF
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onRequireLogin}
              className="px-3.5 py-2 rounded-xl border border-[var(--border)] text-xs font-semibold hover:border-[var(--fg)]"
            >
              Staff Login to Download PDF / Excel
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Working PCs", value: `${summary.working_pcs} / ${summary.total_pcs}`, sub: "Ready for students" },
          { label: "Sent Outside", value: summary.at_vendor_pcs, sub: `${summary.in_repair_pcs} repairing in lab` },
          { label: "Avg Fix Time", value: `${summary.avg_resolution_hours} hrs`, sub: `${summary.open_tickets} open issues` },
          { label: "Parts Cost (30d)", value: `₹${summary.total_parts_cost_30d}`, sub: `${summary.repeat_offenders.length} PCs flagged` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-1">
            <div className="text-xs font-medium text-[var(--muted)]">{kpi.label}</div>
            <div className="text-2xl font-mono font-bold tabular-nums">{kpi.value}</div>
            <div className="text-xs text-[var(--muted)]">{kpi.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-bold">Lab-wise PC Status</h3>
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
                <Bar dataKey="in_repair" name="Under Repair" fill="var(--warn)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="at_vendor" name="Sent Outside" fill="var(--danger)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-bold">Most Common Problems</h3>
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
                <Bar dataKey="count" name="Reports" fill="var(--accent)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--danger)]" />
          <h3 className="text-sm font-bold">PCs Needing Replacement (Broken 3+ times in 30 days)</h3>
        </div>

        {summary.repeat_offenders.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">No repeat-fault PCs in the last 30 days.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                <tr>
                  <th className="py-2 pr-3">PC Code</th>
                  <th className="py-2 pr-3">Lab</th>
                  <th className="py-2 pr-3">Faults (30d)</th>
                  <th className="py-2 pr-3">Parts Cost</th>
                  <th className="py-2">Suggestion</th>
                </tr>
              </thead>
              <tbody>
                {summary.repeat_offenders.map((row) => (
                  <tr key={row.asset_code} className="border-b border-[var(--border)]/60">
                    <td className="py-2.5 pr-3 font-mono font-bold">{row.asset_code}</td>
                    <td className="py-2.5 pr-3">{row.lab_name}</td>
                    <td className="py-2.5 pr-3 font-semibold text-[var(--danger)]">{row.faults_30d}x</td>
                    <td className="py-2.5 pr-3 font-mono">₹{row.total_parts_cost}</td>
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
