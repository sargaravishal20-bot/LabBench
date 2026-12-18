export type PcStatus = "working" | "in_repair" | "at_vendor" | "retired";
export type IssueStatus = "open" | "assigned" | "in_progress" | "at_vendor" | "resolved" | "reopened";
export type IssueCategory = "Hardware / Power" | "Network / LAN" | "OS / Software" | "Keyboard / Mouse";

export interface User {
  id: number;
  name: string;
  email: string;
  role: "student" | "assistant" | "admin";
  department: string;
}

export interface IssueEvent {
  id: number;
  actor_name: string;
  actor_role: string;
  event_type: string;
  message: string;
  created_at: string;
}

export interface IssueSummary {
  id: number;
  computer_id: number;
  asset_code: string;
  lab_name: string;
  category: IssueCategory;
  title: string;
  description: string;
  reported_by: string;
  status: IssueStatus;
  affected_count: number;
  vendor_name: string | null;
  gate_pass_no: string | null;
  sent_to_vendor_at: string | null;
  expected_return_date: string | null;
  days_at_vendor: number | null;
  parts_cost: number;
  parts_note: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  events: IssueEvent[];
}

export interface ComputerBoard {
  id: number;
  lab_id: number;
  asset_code: string;
  row_label: string;
  seat_no: number;
  status: PcStatus;
  specs_override: string | null;
  faults_30d: number;
  repeat_alert: boolean;
  active_issue: IssueSummary | null;
  recent_events: IssueEvent[];
}

export interface Lab {
  id: number;
  code: string;
  name: string;
  block: string;
  incharge_name: string;
  software_profile: string;
  hardware_specs: string;
}

export interface LabBoard {
  lab: Lab;
  counts: {
    total: number;
    working: number;
    in_repair: number;
    at_vendor: number;
    retired: number;
    repeat_alerts: number;
  };
  computers: ComputerBoard[];
}

export interface ReportSummary {
  total_pcs: number;
  working_pcs: number;
  in_repair_pcs: number;
  at_vendor_pcs: number;
  open_tickets: number;
  avg_resolution_hours: number;
  total_parts_cost_30d: number;
  labs: Array<{
    lab_id: number;
    lab_name: string;
    total: number;
    working: number;
    in_repair: number;
    at_vendor: number;
    open_issues: number;
  }>;
  by_category: Array<{
    category: string;
    count: number;
  }>;
  repeat_offenders: Array<{
    asset_code: string;
    lab_name: string;
    faults_30d: number;
    total_parts_cost: number;
    current_status: string;
    recommendation: string;
  }>;
}
