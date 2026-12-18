import type { IssueCategory, IssueStatus, IssueSummary, Lab, LabBoard, ReportSummary, User } from "../types";

const API_BASE = import.meta.env.VITE_API_URL ?? "";
const TOKEN_KEY = "labbench_token";
const USER_KEY = "labbench_user";

export function getStoredAuth(): { token: string | null; user: User | null } {
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);
  if (!token || !rawUser) return { token: null, user: null };
  try {
    return { token, user: JSON.parse(rawUser) as User };
  } catch {
    return { token: null, user: null };
  }
}

export function saveAuth(token: string, user: User): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { token } = getStoredAuth();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
    throw new Error(err.detail || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  listLabs: () => request<Lab[]>("/api/labs"),

  getLabBoard: (labId: number) => request<LabBoard>(`/api/labs/${labId}/board`),

  listIssues: (status?: string) =>
    request<IssueSummary[]>(`/api/issues${status ? `?status=${encodeURIComponent(status)}` : ""}`),

  qrReport: (payload: {
    asset_code: string;
    category: IssueCategory;
    title: string;
    description: string;
    reported_by: string;
    confirm_duplicate?: boolean;
  }) =>
    request<{ duplicate_detected: boolean; message: string; issue: IssueSummary }>("/api/issues/qr-report", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  upvoteIssue: (issueId: number, actor = "Student (+1)") =>
    request<IssueSummary>(`/api/issues/${issueId}/upvote?actor=${encodeURIComponent(actor)}`, {
      method: "POST",
    }),

  updateIssueStatus: (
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
  ) =>
    request<IssueSummary>(`/api/issues/${issueId}/status`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  addIssueNote: (issueId: number, message: string) =>
    request<IssueSummary>(`/api/issues/${issueId}/notes`, {
      method: "POST",
      body: JSON.stringify({ message }),
    }),

  getReportSummary: () => request<ReportSummary>("/api/reports/summary"),

  qrImageUrl: (assetCode: string) => `${API_BASE}/api/computers/${encodeURIComponent(assetCode)}/qr`,

  downloadReport: async (kind: "xlsx" | "pdf") => {
    const { token } = getStoredAuth();
    const res = await fetch(`${API_BASE}/api/reports/export/${kind}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Export failed" }));
      throw new Error(err.detail || "Export failed");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `labbench-maintenance-report.${kind}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
