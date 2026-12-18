import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, clearAuth, getStoredAuth, saveAuth } from "./api/client";
import { AuthModal } from "./components/AuthModal";
import { DashboardView } from "./components/DashboardView";
import { LabFloorPlan } from "./components/LabFloorPlan";
import { PcInspectorDrawer } from "./components/PcInspectorDrawer";
import { ReportFaultModal } from "./components/ReportFaultModal";
import { TopBar, type ActiveTab } from "./components/TopBar";
import { TriageQueueView } from "./components/TriageQueueView";
import type { ComputerBoard, IssueCategory, IssueStatus, User } from "./types";

export default function App() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<ActiveTab>("floor");
  const [selectedLabId, setSelectedLabId] = useState<number | null>(null);
  const [selectedPcCode, setSelectedPcCode] = useState<string | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportPresetCode, setReportPresetCode] = useState<string | undefined>(undefined);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [user, setUser] = useState<User | null>(() => getStoredAuth().user);
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  // Support deep link from QR sticker: /?report=LAB2-PC06
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("report");
    if (code) {
      setReportPresetCode(code.toUpperCase());
      setReportModalOpen(true);
    }
  }, []);

  const labsQuery = useQuery({
    queryKey: ["labs"],
    queryFn: api.listLabs,
  });

  useEffect(() => {
    if (labsQuery.data && labsQuery.data.length > 0 && selectedLabId === null) {
      setSelectedLabId(labsQuery.data[0].id);
    }
  }, [labsQuery.data, selectedLabId]);

  const boardQuery = useQuery({
    queryKey: ["board", selectedLabId],
    queryFn: () => api.getLabBoard(selectedLabId!),
    enabled: selectedLabId !== null,
  });

  const issuesQuery = useQuery({
    queryKey: ["issues"],
    queryFn: () => api.listIssues(),
  });

  const summaryQuery = useQuery({
    queryKey: ["summary"],
    queryFn: api.getReportSummary,
    enabled: activeTab === "reports",
  });

  const selectedPc: ComputerBoard | null =
    selectedPcCode && boardQuery.data
      ? boardQuery.data.computers.find((c) => c.asset_code === selectedPcCode) ?? null
      : null;

  async function refreshAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["board"] }),
      queryClient.invalidateQueries({ queryKey: ["issues"] }),
      queryClient.invalidateQueries({ queryKey: ["summary"] }),
    ]);
  }

  async function handleLogin(email: string, password: string) {
    try {
      const res = await api.login(email, password);
      saveAuth(res.access_token, res.user);
      setUser(res.user);
      toast.success(`Signed in as ${res.user.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Login failed");
      throw err;
    }
  }

  function handleLogout() {
    clearAuth();
    setUser(null);
    toast.success("Signed out");
  }

  async function handleQrReport(payload: {
    asset_code: string;
    category: IssueCategory;
    title: string;
    description: string;
    reported_by: string;
    confirm_duplicate?: boolean;
  }) {
    try {
      const res = await api.qrReport(payload);
      await refreshAll();
      toast.success(res.message);
      setSelectedPcCode(payload.asset_code);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit report");
      throw err;
    }
  }

  async function handleUpvote(issueId: number, actor = "Student (+1)") {
    try {
      await api.upvoteIssue(issueId, actor);
      await refreshAll();
      toast.success("Added +1 confirmation to existing ticket");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to upvote");
    }
  }

  async function handleUpdateStatus(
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
  ) {
    try {
      await api.updateIssueStatus(issueId, payload);
      await refreshAll();
      toast.success(`Updated ticket status to ${payload.status.replace("_", " ")}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
      throw err;
    }
  }

  async function handleInspectFromTriage(assetCode: string) {
    const labs = labsQuery.data ?? [];
    for (const lab of labs) {
      const b = await api.getLabBoard(lab.id);
      if (b.computers.some((c) => c.asset_code === assetCode)) {
        setSelectedLabId(lab.id);
        setSelectedPcCode(assetCode);
        setActiveTab("floor");
        return;
      }
    }
  }

  async function handleDownload(kind: "xlsx" | "pdf") {
    try {
      await api.downloadReport(kind);
      toast.success(`Downloaded ${kind.toUpperCase()} report`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  }

  const openIssueCount = (issuesQuery.data ?? []).filter((i) => i.status !== "resolved").length;

  return (
    <div className="min-h-screen max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-4">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        openCount={openIssueCount}
        user={user}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
        onOpenReport={() => {
          setReportPresetCode(undefined);
          setReportModalOpen(true);
        }}
        onSimulateQr={() => {
          const sample = boardQuery.data?.computers.find((c) => c.status !== "working")?.asset_code ?? boardQuery.data?.computers[0]?.asset_code;
          setReportPresetCode(sample);
          setReportModalOpen(true);
        }}
      />

      {activeTab === "floor" && (
        <LabFloorPlan
          labs={labsQuery.data ?? []}
          selectedLabId={selectedLabId}
          onSelectLab={(id) => {
            setSelectedPcCode(null);
            setSelectedLabId(id);
          }}
          board={boardQuery.data}
          isLoading={boardQuery.isLoading || labsQuery.isLoading}
          onSelectPc={(pc) => setSelectedPcCode(pc.asset_code)}
        />
      )}

      {activeTab === "triage" && (
        <TriageQueueView
          issues={issuesQuery.data ?? []}
          onInspectAsset={handleInspectFromTriage}
        />
      )}

      {activeTab === "reports" && (
        <DashboardView
          summary={summaryQuery.data}
          user={user}
          onDownload={handleDownload}
          onRequireLogin={() => setAuthModalOpen(true)}
        />
      )}

      <PcInspectorDrawer
        pc={selectedPc}
        user={user}
        onClose={() => setSelectedPcCode(null)}
        onUpvote={(id) => handleUpvote(id)}
        onUpdateStatus={handleUpdateStatus}
        onOpenReportForPc={(code) => {
          setReportPresetCode(code);
          setReportModalOpen(true);
        }}
        onRequireLogin={() => setAuthModalOpen(true)}
      />

      <ReportFaultModal
        open={reportModalOpen}
        initialAssetCode={reportPresetCode}
        computers={boardQuery.data?.computers ?? []}
        onClose={() => setReportModalOpen(false)}
        onSubmit={handleQrReport}
        onUpvoteExisting={(id, actor) => handleUpvote(id, actor)}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onLogin={handleLogin}
      />
    </div>
  );
}
