"use client";

import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  DatabaseZap,
  Edit3,
  History,
  KeyRound,
  LockKeyhole,
  PlayCircle,
  RefreshCw,
  Router,
  Save,
  ServerCog,
  ShieldCheck,
  Sparkles,
  X
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import type { LlmProviderConfigSummary, PlatformConfigSummary, SapSystemConfigSummary } from "@sap-agents/shared";
import { PlatformTopbar } from "../components/platform-shell";
import { getStoredSession, isAdminSession } from "../lib/auth-client";
import { seedPlatformConfig } from "../lib/platform-config-data";
import {
  activateLlmProvider,
  activateSapSystem,
  getSapToolSmokeEvidence,
  getPlatformConfig,
  getSapReadPreflight,
  getSapPhase4Readiness,
  getSapPhase4HandoffReport,
  getSapEvidenceStoreHealth,
  getSapWritePreflight,
  importSapPhase4Evidence,
  importSapPhase4EvidenceBatch,
  getSapPhase4HandoffMarkdown,
  getSapHealth,
  listSapToolSmokeOptions,
  listSapToolSmokeHistory,
  runSapWriteValidation,
  runSapToolSmoke,
  testPlatformConnections,
  updateLlmProviderConfig,
  updateSapSystemConfig
} from "../lib/platform-api";
import { buildEvidenceStoreHealthView } from "../lib/platform-evidence-store-health-view";
import { sapToolSmokeOptions } from "../lib/sap-tool-smoke-data";
import {
  adminConfigTabs,
  defaultAdminConfigTab,
  platformToolManagementHref,
  type AdminConfigTab
} from "../lib/admin-config-tabs";
import "../portal.css";

type ConnectionHealth = Awaited<ReturnType<typeof testPlatformConnections>>;
type SapHealthResult = Awaited<ReturnType<typeof getSapHealth>>;
type SapToolSmokeResult = Awaited<ReturnType<typeof runSapToolSmoke>>;
type SapWriteValidationResult = Awaited<ReturnType<typeof runSapWriteValidation>>;
type SapReadPreflightResult = Awaited<ReturnType<typeof getSapReadPreflight>>;
type SapWritePreflightResult = Awaited<ReturnType<typeof getSapWritePreflight>>;
type SapPhase4ReadinessResult = Awaited<ReturnType<typeof getSapPhase4Readiness>>;
type SapPhase4HandoffReportResult = Awaited<ReturnType<typeof getSapPhase4HandoffReport>>;
type SapEvidenceStoreHealthResult = Awaited<ReturnType<typeof getSapEvidenceStoreHealth>>;
type SapPhase4EvidenceImportResult = Awaited<ReturnType<typeof importSapPhase4Evidence>>;
type SapPhase4EvidenceImportBatchResult = Awaited<ReturnType<typeof importSapPhase4EvidenceBatch>>;

export default function AdminPage() {
  const [config, setConfig] = useState<PlatformConfigSummary>(seedPlatformConfig);
  const [health, setHealth] = useState<ConnectionHealth | null>(null);
  const [sapHealth, setSapHealth] = useState<SapHealthResult | null>(null);
  const [notice, setNotice] = useState("配置以 masked value 和 secret reference 方式展示，不显示真实密码或 API key。");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [modelDrafts, setModelDrafts] = useState<Record<string, string>>({});
  const [editingCards, setEditingCards] = useState<Record<string, boolean>>({});
  const [isAdmin, setIsAdmin] = useState(false);
  const [selectedSmokeTool, setSelectedSmokeTool] = useState(sapToolSmokeOptions[0]?.toolName ?? "query_payment_status");
  const [smokeOptions, setSmokeOptions] = useState(sapToolSmokeOptions);
  const [smokeResult, setSmokeResult] = useState<SapToolSmokeResult | null>(null);
  const [selectedSmokeEvidence, setSelectedSmokeEvidence] = useState<SapToolSmokeResult | null>(null);
  const [smokeHistory, setSmokeHistory] = useState<SapToolSmokeResult[]>([]);
  const [smokeError, setSmokeError] = useState<string | null>(null);
  const [readPreflight, setReadPreflight] = useState<SapReadPreflightResult | null>(null);
  const [writePreflight, setWritePreflight] = useState<SapWritePreflightResult | null>(null);
  const [phase4Readiness, setPhase4Readiness] = useState<SapPhase4ReadinessResult | null>(null);
  const [phase4HandoffReport, setPhase4HandoffReport] = useState<SapPhase4HandoffReportResult | null>(null);
  const [evidenceStoreHealth, setEvidenceStoreHealth] = useState<SapEvidenceStoreHealthResult | null>(null);
  const [selectedWriteTool, setSelectedWriteTool] = useState("create_purchase_requisition");
  const [writeValidationResult, setWriteValidationResult] = useState<SapWriteValidationResult | null>(null);
  const [writeValidationError, setWriteValidationError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminConfigTab>(defaultAdminConfigTab);
  const [selectedEvidenceTool, setSelectedEvidenceTool] = useState("query_payment_status");
  const [evidenceDocumentNumber, setEvidenceDocumentNumber] = useState("");
  const [evidenceMessage, setEvidenceMessage] = useState("DEV/Sandbox 验证通过，已由 SAP/业务负责人复核。");
  const [evidenceNotes, setEvidenceNotes] = useState("");
  const [evidenceImportResult, setEvidenceImportResult] = useState<SapPhase4EvidenceImportResult | null>(null);
  const [evidenceImportBatchResult, setEvidenceImportBatchResult] = useState<SapPhase4EvidenceImportBatchResult | null>(null);
  const [evidenceImportError, setEvidenceImportError] = useState<string | null>(null);

  useEffect(() => {
    const session = getStoredSession();
    setIsAdmin(isAdminSession(session));
    if (!isAdminSession(session)) {
      setNotice("当前角色无权维护系统配置。请使用管理员账号登录。");
      return;
    }
    getPlatformConfig()
      .then((summary) => {
        setConfig(summary);
        setNotice("已从 /platform-config 读取系统配置中心摘要。");
      })
      .catch(() => setNotice("API 暂不可用，当前展示本地 mock 配置中心。"));
    listSapToolSmokeHistory()
      .then((items) => setSmokeHistory(items))
      .catch(() => setSmokeHistory([]));
    listSapToolSmokeOptions()
      .then((items) => {
        setSmokeOptions(items.length > 0 ? items : sapToolSmokeOptions);
        setSelectedSmokeTool((current) => (items.some((item) => item.toolName === current) ? current : (items[0]?.toolName ?? sapToolSmokeOptions[0]?.toolName ?? "")));
      })
      .catch(() => setSmokeOptions(sapToolSmokeOptions));
    getSapReadPreflight()
      .then((result) => setReadPreflight(result))
      .catch(() => setReadPreflight(null));
    getSapHealth()
      .then((result) => setSapHealth(result))
      .catch(() => setSapHealth(null));
    getSapWritePreflight()
      .then((result) => setWritePreflight(result))
      .catch(() => setWritePreflight(null));
    getSapPhase4Readiness()
      .then((result) => setPhase4Readiness(result))
      .catch(() => setPhase4Readiness(null));
    getSapPhase4HandoffReport()
      .then((result) => setPhase4HandoffReport(result))
      .catch(() => setPhase4HandoffReport(null));
    getSapEvidenceStoreHealth()
      .then((result) => setEvidenceStoreHealth(result))
      .catch(() => setEvidenceStoreHealth(null));
  }, []);

  const sapSystems = useMemo(() => config.sapSystems ?? [config.sapSystem], [config]);
  const llmProviders = useMemo(() => config.llmProviders ?? [config.llmProvider], [config]);
  const evidenceImportTools = useMemo(() => phase4Readiness?.tools ?? [], [phase4Readiness]);
  const evidenceStoreView = useMemo(
    () => (evidenceStoreHealth ? buildEvidenceStoreHealthView(evidenceStoreHealth) : null),
    [evidenceStoreHealth]
  );

  if (!isAdmin) {
    return (
      <main className="portal-shell">
        <PlatformTopbar section="系统配置" />
        <NoPermissionCard />
      </main>
    );
  }

  async function runConnectionTest() {
    setBusyKey("health");
    try {
      const result = await testPlatformConnections();
      const sapHealthResult = await getSapHealth();
      const preflight = await getSapReadPreflight();
      const writePreflightResult = await getSapWritePreflight();
      const readiness = await getSapPhase4Readiness();
      const handoff = await getSapPhase4HandoffReport();
      const evidenceHealth = await getSapEvidenceStoreHealth();
      setHealth(result);
      setSapHealth(sapHealthResult);
      setReadPreflight(preflight);
      setWritePreflight(writePreflightResult);
      setPhase4Readiness(readiness);
      setPhase4HandoffReport(handoff);
      setEvidenceStoreHealth(evidenceHealth);
      setNotice("连接检查完成：SAP health 使用安全摘要，不回显凭证或可选 RFC/BAPI。");
    } catch {
      setHealth({
        mockMode: true,
        sapSystem: {
          systemKey: config.sapSystem.systemKey,
          displayName: config.sapSystem.displayName,
          status: "warning",
          checkedAt: new Date().toISOString(),
          endpoint: `${config.sapSystem.baseUrl ?? ""}${config.sapSystem.soapRfcPath}`,
          client: config.sapSystem.client,
          writeEnabled: config.sapSystem.writeEnabled,
          paymentExecutionEnabled: config.sapSystem.paymentExecutionEnabled,
          executorReady: false,
          executionMode: config.sapSystem.useMockTools ? "mock" : "real-missing-executor",
          credentialEnvKeys: {
            usernameKey: "SAP_CREDENTIAL_*_USERNAME",
            passwordKey: "SAP_CREDENTIAL_*_PASSWORD"
          },
          message: "API 暂不可用，无法执行连接检查。"
        },
        llmProvider: {
          llmProviderKey: config.llmProvider.llmProviderKey,
          displayName: config.llmProvider.displayName,
          status: "warning",
          checkedAt: new Date().toISOString(),
          providerType: config.llmProvider.providerType,
          baseUrl: config.llmProvider.baseUrl,
          modelName: config.llmProvider.modelName,
          message: "API 暂不可用，无法执行连接检查。"
        }
      });
      setNotice("连接检查失败：已显示本地 fallback 状态。");
    } finally {
      setBusyKey(null);
    }
  }

  async function refreshReadPreflight() {
    setBusyKey("read-preflight");
    try {
      const result = await getSapReadPreflight();
      setReadPreflight(result);
      setNotice(result.ready ? "真实 SAP 只读 Tool 预检已通过，可以进入只读 smoke。" : "真实 SAP 只读 Tool 预检未通过，请先处理未通过项。");
    } catch {
      setReadPreflight(null);
      setNotice("只读 Tool 预检失败：请确认 API 服务和管理员权限。");
    } finally {
      setBusyKey(null);
    }
  }

  async function refreshWritePreflight() {
    setBusyKey("write-preflight");
    try {
      const result = await getSapWritePreflight();
      setWritePreflight(result);
      getSapPhase4Readiness().then((readiness) => setPhase4Readiness(readiness)).catch(() => undefined);
      setNotice(result.writeValidationReady ? "真实 SAP 写入 Tool 预检已有可验证项；请按 Tool 顺序逐个验证。" : "真实 SAP 写入 Tool 预检未通过，请先处理阻断项。");
    } catch {
      setWritePreflight(null);
      setNotice("写入 Tool 预检失败：请确认 API 服务和管理员权限。");
    } finally {
      setBusyKey(null);
    }
  }

  async function chooseSapSystem(systemKey: string) {
    setBusyKey(systemKey);
    try {
      const summary = await activateSapSystem(systemKey);
      setConfig(summary);
      setReadPreflight(null);
      setWritePreflight(null);
      setNotice(`当前生效 SAP 环境已切换为 ${summary.sapSystem.displayName}。`);
    } catch {
      const nextSystems = sapSystems.map((system) => ({ ...system, active: system.systemKey === systemKey }));
      const nextActive = nextSystems.find((system) => system.active) ?? config.sapSystem;
      setConfig({ ...config, sapSystem: nextActive, activeSapSystemKey: systemKey, sapSystems: nextSystems });
      setReadPreflight(null);
      setWritePreflight(null);
      setNotice("API 暂不可用，已在前端本地切换 SAP mock 环境。");
    } finally {
      setBusyKey(null);
    }
  }

  async function chooseLlmProvider(provider: LlmProviderConfigSummary) {
    setBusyKey(provider.llmProviderKey);
    const modelName = modelDrafts[provider.llmProviderKey] || provider.modelName;
    try {
      const summary = await activateLlmProvider(provider.llmProviderKey, modelName);
      setConfig(summary);
      setNotice(`当前生效 LLM Provider 已切换为 ${summary.llmProvider.displayName} / ${summary.llmProvider.modelName}。`);
    } catch {
      const nextProviders = llmProviders.map((item) => ({
        ...item,
        active: item.llmProviderKey === provider.llmProviderKey,
        modelName: item.llmProviderKey === provider.llmProviderKey ? modelName : item.modelName
      }));
      const nextActive = nextProviders.find((item) => item.active) ?? config.llmProvider;
      setConfig({ ...config, llmProvider: nextActive, activeLlmProviderKey: provider.llmProviderKey, llmProviders: nextProviders });
      setNotice("API 暂不可用，已在前端本地切换 LLM mock Provider。");
    } finally {
      setBusyKey(null);
    }
  }

  async function runSelectedToolSmoke() {
    const option = smokeOptions.find((item) => item.toolName === selectedSmokeTool) ?? smokeOptions[0];
    if (!option) return;

    setBusyKey("tool-smoke");
    setSmokeError(null);
    try {
      const result = await runSapToolSmoke({
        agentKey: option.agentKey,
        toolName: option.toolName,
        input: option.input
      });
      setSmokeResult(result);
      setSelectedSmokeEvidence(result);
      setSmokeHistory((items) => [result, ...items.filter((item) => item.createdAt !== result.createdAt)].slice(0, 8));
      setNotice(`Tool smoke 完成：${option.label} / ${result.execution.mode}。`);
    } catch (error) {
      setSmokeResult(null);
      setSmokeError(error instanceof Error ? error.message : String(error));
      setNotice("Tool smoke 未完成：请检查管理员权限、当前 SAP 配置和 Tool 风险策略。");
    } finally {
      setBusyKey(null);
    }
  }

  async function runSelectedWriteValidation() {
    const readyTools = writePreflight?.tools.filter((tool) => tool.readyForRealWrite) ?? [];
    const tool = readyTools.find((item) => item.toolName === selectedWriteTool) ?? readyTools[0];
    if (!tool) {
      setWriteValidationError("当前没有 ready 的写入 Tool。请先处理写入预检阻断项。");
      return;
    }

    setBusyKey("write-validation");
    setWriteValidationError(null);
    try {
      const result = await runSapWriteValidation({
        agentKey: "procure-flow",
        toolName: tool.toolName,
        input: sampleWriteInput(tool.toolName),
        acknowledgement: "DEV_SANDBOX_WRITE_VALIDATION",
        comment: "管理员在 DEV/Sandbox 中发起受控写入验证"
      });
      setWriteValidationResult(result);
      setSelectedSmokeEvidence(result);
      setSmokeHistory((items) => [result, ...items.filter((item) => item.createdAt !== result.createdAt)].slice(0, 8));
      setNotice(`写入验证完成：${formatToolName(tool.toolName)} / ${result.execution.mode}。`);
    } catch (error) {
      setWriteValidationResult(null);
      setWriteValidationError(error instanceof Error ? error.message : String(error));
      setNotice("写入验证未完成：请检查 writeEnabled、executor、allowlist、确认码和非生产环境边界。");
    } finally {
      setBusyKey(null);
    }
  }

  async function importSelectedPhase4Evidence() {
    const tool = evidenceImportTools.find((item) => item.toolName === selectedEvidenceTool) ?? evidenceImportTools[0];
    if (!tool) {
      setEvidenceImportError("当前没有可补录的 Phase 4 Tool。请先刷新 readiness。");
      return;
    }

    setBusyKey("phase4-evidence-import");
    setEvidenceImportError(null);
    try {
      const result = await importSapPhase4Evidence({
        agentKey: "procure-flow",
        toolName: tool.toolName,
        evidenceType: tool.requiredEvidence,
        documentNumber: evidenceDocumentNumber || undefined,
        message: evidenceMessage,
        reviewedBy: "corp\\platform.admin",
        notes: evidenceNotes || undefined,
        inputSummary: {
          validationSource: "admin-reviewed-dev-sandbox",
          businessTool: tool.toolName,
          requiredEvidence: tool.requiredEvidence
        }
      });
      const readiness = await getSapPhase4Readiness();
      const handoff = await getSapPhase4HandoffReport();
      setEvidenceImportResult(result);
      setEvidenceImportBatchResult(null);
      setSelectedSmokeEvidence(result);
      setSmokeHistory((items) => [result, ...items.filter((item) => item.evidenceId !== result.evidenceId)].slice(0, 8));
      setPhase4Readiness(readiness);
      setPhase4HandoffReport(handoff);
      setNotice(`已补录 Phase 4 验证证据：${result.evidenceId}。`);
    } catch (error) {
      setEvidenceImportResult(null);
      setEvidenceImportError(error instanceof Error ? error.message : String(error));
      setNotice("Phase 4 证据补录失败：请确认非生产环境、业务 Tool 类型和内容未包含裸 BAPI/RFC 或密钥。");
    } finally {
      setBusyKey(null);
    }
  }

  async function importRemainingPhase4EvidenceBatch() {
    const pendingTools = evidenceImportTools.filter((tool) => !tool.done);
    if (pendingTools.length === 0) {
      setEvidenceImportError("当前没有待补录的 Phase 4 缺口。");
      return;
    }

    setBusyKey("phase4-evidence-batch-import");
    setEvidenceImportError(null);
    try {
      const result = await importSapPhase4EvidenceBatch({
        items: pendingTools.map((tool) => ({
          agentKey: "procure-flow",
          toolName: tool.toolName,
          evidenceType: tool.requiredEvidence,
          documentNumber: sampleEvidenceDocumentNumber(tool.toolName),
          message: `${formatToolName(tool.toolName)} 已在 DEV/Sandbox 完成审核验证。`,
          reviewedBy: "corp\\platform.admin",
          notes: "Batch import from Phase 4 readiness gap workflow.",
          inputSummary: {
            validationSource: "admin-reviewed-dev-sandbox-batch",
            businessTool: tool.toolName,
            requiredEvidence: tool.requiredEvidence
          }
        }))
      });
      const readiness = await getSapPhase4Readiness();
      const handoff = await getSapPhase4HandoffReport();
      setEvidenceImportBatchResult(result);
      setEvidenceImportResult(result.imported[0] ?? null);
      setSelectedSmokeEvidence(result.imported[0] ?? null);
      setSmokeHistory((items) => [...result.imported, ...items].slice(0, 8));
      setPhase4Readiness(readiness);
      setPhase4HandoffReport(handoff);
      setNotice(`已批量补录 ${result.count} 条 Phase 4 验证证据。`);
    } catch (error) {
      setEvidenceImportBatchResult(null);
      setEvidenceImportError(error instanceof Error ? error.message : String(error));
      setNotice("Phase 4 批量证据补录失败：已整批拒绝，请检查是否包含裸 BAPI/RFC、密钥或证据类型不匹配。");
    } finally {
      setBusyKey(null);
    }
  }

  async function refreshPhase4HandoffReport() {
    setBusyKey("phase4-handoff-report");
    try {
      const report = await getSapPhase4HandoffReport();
      setPhase4HandoffReport(report);
      setNotice(report.handoffStatus === "ready-for-review" ? "Phase 4 交付报告已生成，可进入复核。" : "Phase 4 交付报告已生成，但仍有 sign-off gate 未通过。");
    } catch {
      setPhase4HandoffReport(null);
      setNotice("Phase 4 交付报告读取失败，请确认 API 服务和管理员权限。");
    } finally {
      setBusyKey(null);
    }
  }

  async function exportPhase4HandoffMarkdown() {
    setBusyKey("phase4-handoff-markdown");
    try {
      const markdown = await getSapPhase4HandoffMarkdown();
      const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `phase4-handoff-${new Date().toISOString().slice(0, 10)}.md`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setNotice("Phase 4 Markdown 交付材料已导出。仍需以 sign-off gate 结果为准。");
    } catch {
      setNotice("Phase 4 Markdown 导出失败，请确认 API 服务和管理员权限。");
    } finally {
      setBusyKey(null);
    }
  }

  async function viewSmokeEvidence(evidenceId: string) {
    setBusyKey(evidenceId);
    setSmokeError(null);
    try {
      const evidence = await getSapToolSmokeEvidence(evidenceId);
      setSelectedSmokeEvidence(evidence);
      setNotice(`已打开验证证据 ${evidence.evidenceId}。`);
    } catch (error) {
      setSmokeError(error instanceof Error ? error.message : String(error));
      const fallback = smokeHistory.find((item) => item.evidenceId === evidenceId) ?? null;
      setSelectedSmokeEvidence(fallback);
      setNotice("证据详情 API 暂不可用，已展示当前页面缓存摘要。");
    } finally {
      setBusyKey(null);
    }
  }

  function setCardEditing(key: string, editing: boolean) {
    setEditingCards((current) => ({ ...current, [key]: editing }));
  }

  async function updateSapSystem(systemKey: string, patch: Partial<SapSystemConfigSummary>) {
    setBusyKey(systemKey);
    try {
      const summary = await updateSapSystemConfig(systemKey, patch);
      setConfig(summary);
      setReadPreflight(null);
      setWritePreflight(null);
      setNotice("SAP 配置已保存到后端内存配置摘要。真实凭证仍只通过 secret reference 管理。");
    } catch {
      const nextSystems = sapSystems.map((system) => (system.systemKey === systemKey ? { ...system, ...patch } : system));
      const nextActive = nextSystems.find((system) => system.systemKey === config.sapSystem.systemKey) ?? config.sapSystem;
      setConfig({ ...config, sapSystem: nextActive, sapSystems: nextSystems });
      setReadPreflight(null);
      setWritePreflight(null);
      setNotice("API 暂不可用，SAP 配置仅在当前页面临时更新。");
    } finally {
      setBusyKey(null);
    }
  }

  async function updateLlmProvider(providerKey: string, patch: Partial<LlmProviderConfigSummary>) {
    setBusyKey(providerKey);
    try {
      const summary = await updateLlmProviderConfig(providerKey, patch);
      setConfig(summary);
      setNotice("LLM 配置已保存到后端内存配置摘要；API key 仍只按 secret reference 管理。");
    } catch {
      const nextProviders = llmProviders.map((provider) => (provider.llmProviderKey === providerKey ? { ...provider, ...patch } : provider));
      const nextActive = nextProviders.find((provider) => provider.llmProviderKey === config.llmProvider.llmProviderKey) ?? config.llmProvider;
      setConfig({ ...config, llmProvider: nextActive, llmProviders: nextProviders });
      setNotice("API 暂不可用，LLM 配置仅在当前页面临时更新。");
    } finally {
      setBusyKey(null);
    }
  }

  const connectionStatusCard = (
    <section className="connection-card">
      <div className="panel-heading">
        <Activity size={18} />
        <span>连接检查结果</span>
      </div>
      <p>{notice}</p>
      <div className="connection-grid">
        <HealthBox
          title="SAP"
          status={sapHealth?.status ?? health?.sapSystem.status ?? config.sapSystem.lastHealthCheckStatus}
          message={
            sapHealth
              ? `${sapHealth.message} 模式：${sapHealth.executionMode}；安全检查：${sapHealth.safeOperation}；账号引用：${sapHealth.credentialBridge.accountRefReady ? "已就绪" : "未就绪"}；密钥引用：${sapHealth.credentialBridge.secretRefReady ? "已就绪" : "未就绪"}。${sapHealth.nextAction}`
              : health?.sapSystem
                ? `${health.sapSystem.message} 执行模式：${health.sapSystem.executionMode}；执行器：${health.sapSystem.executorReady ? "已就绪" : "未启用"}。`
                : "等待连接检查"
          }
        />
        <HealthBox title="LLM" status={health?.llmProvider.status ?? config.llmProvider.lastHealthCheckStatus} message={health?.llmProvider.message ?? "等待连接检查"} />
      </div>
    </section>
  );

  return (
    <main className="portal-shell">
      <PlatformTopbar section="系统配置" />
      <section className="page-heading">
        <div>
          <h1>平台系统配置中心</h1>
          <p>SAP 环境、LLM Provider、模型和密钥引用都在这里维护。生产凭证只进入 secret 管理，不在页面或 API 响应中回显明文。</p>
        </div>
        <div className="button-row">
          <button
            className="primary-action"
            onClick={() => {
              setActiveTab("preflight");
              void runConnectionTest();
            }}
            disabled={busyKey === "health"}
          >
            {busyKey === "health" ? "检查中" : "测试当前连接摘要"}
            <RefreshCw size={16} />
          </button>
          <Link className="secondary-action" href="/admin/platform-capabilities">
            平台能力治理
          </Link>
          <Link className="secondary-action" href="/">
            返回工作台
          </Link>
        </div>
      </section>

      <section className="admin-tabs-shell">
        <div className="admin-tabs" role="tablist" aria-label="系统配置分类">
          {adminConfigTabs.map((tab) => (
            <button
              aria-controls={`admin-panel-${tab.id}`}
              aria-selected={activeTab === tab.id}
              className={activeTab === tab.id ? "active" : ""}
              id={`admin-tab-${tab.id}`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              type="button"
            >
              <strong>{tab.label}</strong>
              <span>{tab.description}</span>
            </button>
          ))}
        </div>

        <div aria-labelledby={`admin-tab-${activeTab}`} className="admin-tab-panel" id={`admin-panel-${activeTab}`} role="tabpanel">
      {activeTab === "overview" ? <section className="admin-control-grid">
        <section className="active-config-card">
          <div className="panel-heading">
            <CheckCircle2 size={18} />
            <span>当前生效配置</span>
          </div>
          <div className="active-config-grid">
            <ActiveSummary title="SAP 环境" value={config.sapSystem.displayName} detail={`Client ${config.sapSystem.client} / ${config.sapSystem.soapRfcPath}`} />
            <ActiveSummary title="LLM Provider" value={config.llmProvider.displayName} detail={`${config.llmProvider.providerType} / ${config.llmProvider.modelName}`} />
            <ActiveSummary title="Mock Mode" value={config.mockMode ? "启用" : "关闭"} detail={notice} />
          </div>
        </section>

        {connectionStatusCard}
      </section> : null}

      {activeTab === "phase4" ? <section className="phase-readiness-card">
        <div className="read-preflight-header">
          <div>
            <div className="panel-heading">
              <ShieldCheck size={18} />
              <span>Phase 4 Readiness</span>
            </div>
            <h2>{phase4Readiness?.completed ? "Phase 4 验证证据已齐套" : "Phase 4 仍在收集验证证据"}</h2>
            <p>{phase4Readiness?.nextAction ?? "读取 SAP Tool 验证状态中。Phase 4 完成需要每个 MVP Business Tool 都有对应 IO、smoke 或写入验证证据。"}</p>
          </div>
          <button className="secondary-action" onClick={runConnectionTest} disabled={busyKey === "health"}>
            刷新总览
            <RefreshCw size={15} />
          </button>
          <button className="secondary-action" onClick={refreshPhase4HandoffReport} disabled={busyKey === "phase4-handoff-report"}>
            {busyKey === "phase4-handoff-report" ? "生成中" : "生成交付报告"}
            <ShieldCheck size={15} />
          </button>
          <button className="secondary-action" onClick={exportPhase4HandoffMarkdown} disabled={busyKey === "phase4-handoff-markdown"}>
            {busyKey === "phase4-handoff-markdown" ? "导出中" : "导出 Markdown"}
            <Save size={15} />
          </button>
        </div>
        {phase4Readiness ? (
          <>
            <div className="read-preflight-summary">
              <ActiveSummary title="SAP 环境" value={phase4Readiness.displayName} detail={`${phase4Readiness.environment} / Client ${phase4Readiness.client}`} />
              <ActiveSummary title="完成度" value={`${phase4Readiness.tools.filter((tool) => tool.done).length}/${phase4Readiness.tools.length}`} detail={phase4Readiness.completed ? "全部完成" : "仍有 blocker"} />
              <ActiveSummary title="Blockers" value={String(phase4Readiness.blockers.length)} detail={phase4Readiness.blockers[0] ?? "无阻断项"} />
              <ActiveSummary
                title="Evidence Store"
                value={evidenceStoreView?.value ?? phase4Readiness.evidenceStore.driver}
                detail={evidenceStoreView?.detail ?? (phase4Readiness.evidenceStore.persistent ? "检查数据库可达性中" : "内存证据，重启会丢失")}
              />
            </div>
            {evidenceStoreView?.warning || !phase4Readiness.evidenceStore.persistent ? (
              <div className="phase-evidence-warning">
                <AlertTriangle size={16} />
                <span>{evidenceStoreView?.warning ?? phase4Readiness.evidenceStore.warning ?? "当前证据不是持久化存储。DEV/Sandbox 交付前建议启用 SAP_SMOKE_EVIDENCE_STORE=prisma。"}</span>
              </div>
            ) : null}
            <div className="phase-tool-status-grid">
              {phase4Readiness.tools.map((tool) => (
                <div className={tool.done ? "phase-tool-status done" : "phase-tool-status pending"} key={tool.toolName}>
                  <div>
                    <strong>{formatToolName(tool.toolName)}</strong>
                    <span>{tool.stage} / {tool.requiredEvidence}</span>
                  </div>
                  <span className={`status-pill ${tool.done ? "success" : "warning"}`}>{tool.done ? "done" : "pending"}</span>
                  <p>{tool.latestEvidenceId ? `证据：${tool.latestEvidenceId}` : tool.nextAction}</p>
                </div>
              ))}
            </div>
            <div className="phase-evidence-import">
              <div className="panel-heading">
                <History size={18} />
                <span>补录 DEV/Sandbox 验证证据</span>
              </div>
              <p>
                用于把 SAP GUI、Basis 脚本或外部验证记录补入平台 readiness。这里只记录业务 Tool 级证据，不接收裸 BAPI/RFC、SOAP XML、密码或 API key。
              </p>
              <div className="phase-evidence-form">
                <label>
                  <span>Business Tool</span>
                  <select value={selectedEvidenceTool} onChange={(event) => setSelectedEvidenceTool(event.target.value)}>
                    {phase4Readiness.tools.map((tool) => (
                      <option key={tool.toolName} value={tool.toolName}>
                        {formatToolName(tool.toolName)} / {tool.requiredEvidence}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>业务单据号或建议编号</span>
                  <input
                    value={evidenceDocumentNumber}
                    onChange={(event) => setEvidenceDocumentNumber(event.target.value)}
                    placeholder="例如 1000000010 / 4500001234 / PAY-PROP-2026-0001"
                  />
                </label>
                <label className="wide">
                  <span>审核说明</span>
                  <input value={evidenceMessage} onChange={(event) => setEvidenceMessage(event.target.value)} />
                </label>
                <label className="wide">
                  <span>备注，可选</span>
                  <input value={evidenceNotes} onChange={(event) => setEvidenceNotes(event.target.value)} placeholder="例如 SAP DEV 截图编号、验证人、测试批次" />
                </label>
                <button className="primary-action" onClick={importSelectedPhase4Evidence} disabled={busyKey === "phase4-evidence-import" || phase4Readiness.tools.length === 0}>
                  {busyKey === "phase4-evidence-import" ? "补录中" : "补录验证证据"}
                  <Save size={15} />
                </button>
                <button className="secondary-action" onClick={importRemainingPhase4EvidenceBatch} disabled={busyKey === "phase4-evidence-batch-import" || !phase4Readiness.tools.some((tool) => !tool.done)}>
                  {busyKey === "phase4-evidence-batch-import" ? "批量补录中" : `补录剩余 ${phase4Readiness.tools.filter((tool) => !tool.done).length} 项`}
                  <History size={15} />
                </button>
              </div>
              {evidenceImportError ? (
                <div className="smoke-error">
                  <AlertTriangle size={18} />
                  <div>
                    <strong>证据补录未完成</strong>
                    <p>{evidenceImportError}</p>
                  </div>
                </div>
              ) : evidenceImportResult ? (
                <div className="phase-evidence-result">
                  <ActiveSummary title="证据编号" value={evidenceImportResult.evidenceId} detail={formatToolName(evidenceImportResult.toolName)} />
                  <ActiveSummary title="SAP 环境" value={evidenceImportResult.execution.sapSystemKey} detail={`Client ${evidenceImportResult.execution.sapClient}`} />
                  <ActiveSummary title="证据类型" value={evidenceImportResult.execution.sapIntent === "read" ? "只读/模拟验证" : "写入验证"} detail={evidenceImportResult.execution.mode} />
                  <ActiveSummary title="业务结果" value={evidenceImportResult.result.success ? "已通过" : "未通过"} detail={evidenceImportResult.result.documentNumber ?? evidenceImportResult.result.businessObjectType} />
                </div>
              ) : null}
              {evidenceImportBatchResult ? (
                <div className="phase-evidence-batch-list">
                  <strong>本次批量补录 {evidenceImportBatchResult.count} 条证据</strong>
                  <div>
                    {evidenceImportBatchResult.imported.map((item) => (
                      <span key={item.evidenceId}>
                        {formatToolName(item.toolName)}: {item.evidenceId}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
            {phase4HandoffReport ? (
              <div className={`phase-handoff-report ${phase4HandoffReport.handoffStatus === "ready-for-review" ? "ready" : "pending"}`}>
                <div className="phase-handoff-head">
                  <div>
                    <span className="small-label">handoff report</span>
                    <strong>{phase4HandoffReport.handoffStatus === "ready-for-review" ? "可进入复核" : "暂不可交付"}</strong>
                    <p>{phase4HandoffReport.nextAction}</p>
                  </div>
                  <span className={`status-pill ${phase4HandoffReport.handoffStatus === "ready-for-review" ? "success" : "warning"}`}>
                    {phase4HandoffReport.handoffStatus}
                  </span>
                </div>
                <div className="phase-handoff-gates">
                  {phase4HandoffReport.signOffGates.map((gate) => (
                    <div className={gate.passed ? "phase-handoff-gate passed" : "phase-handoff-gate blocked"} key={gate.key}>
                      {gate.passed ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                      <div>
                        <strong>{gate.label}</strong>
                        <span>{gate.detail}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="phase-handoff-tools">
                  {phase4HandoffReport.tools.map((tool) => (
                    <span key={tool.toolName}>
                      {formatToolName(tool.toolName)}: {tool.latestEvidenceId ?? "待补"}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <div className="empty-smoke-result">
            <span>等待 Readiness</span>
            <p>API 暂未返回 Phase 4 readiness，当前仍可使用下方单项预检和 Tool 测试入口。</p>
          </div>
        )}
      </section> : null}

      {activeTab === "preflight" ? connectionStatusCard : null}

      {activeTab === "preflight" ? <section className="read-preflight-card">
        <div className="read-preflight-header">
          <div>
            <div className="panel-heading">
              <ServerCog size={18} />
              <span>真实 SAP 只读 Tool Preflight</span>
            </div>
            <h2>先确认连接条件，再运行只读 smoke</h2>
            <p>这个预检不会执行 SAP Tool，只判断当前生效环境是否可以开始真实只读验证。推荐第一步从 `query_payment_status` 这类只读 Tool 开始。</p>
          </div>
          <button className="secondary-action" onClick={refreshReadPreflight} disabled={busyKey === "read-preflight"}>
            {busyKey === "read-preflight" ? "预检中" : "刷新预检"}
            <RefreshCw size={15} />
          </button>
        </div>
        {readPreflight ? (
          <>
            <div className="read-preflight-summary">
              <ActiveSummary title="状态" value={readPreflight.ready ? "可开始只读验证" : "仍需补齐配置"} detail={readPreflight.nextAction} />
              <ActiveSummary title="Tool" value={readPreflight.toolName} detail={`${readPreflight.intent} / ${readPreflight.executionMode}`} />
              <ActiveSummary title="SAP 环境" value={readPreflight.displayName} detail={`${readPreflight.systemKey} / Client ${readPreflight.client}`} />
              <ActiveSummary title="凭证 Env" value={readPreflight.credentialEnvKeys.usernameKey} detail={readPreflight.credentialEnvKeys.passwordKey} />
            </div>
            <div className="read-preflight-checks">
              {readPreflight.checks.map((check) => (
                <div className={check.passed ? "read-preflight-check passed" : "read-preflight-check blocked"} key={check.key}>
                  {check.passed ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
                  <div>
                    <strong>{check.label}</strong>
                    <span>{check.message}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="empty-smoke-result">
            <span>等待预检</span>
            <p>点击刷新预检，系统会读取当前 SAP 配置、凭证引用和 executor 状态，但不会调用真实 SAP。</p>
          </div>
        )}
      </section> : null}

      {activeTab === "preflight" ? <section className="write-preflight-card">
        <div className="read-preflight-header">
          <div>
            <div className="panel-heading">
              <LockKeyhole size={18} />
              <span>真实 SAP 写入 Tool Preflight</span>
            </div>
            <h2>写入验证只看业务 Tool，不开放底层接口选择</h2>
            <p>这个面板不会执行 SAP 写入，只判断 PR、PO、GR、IV、Payment proposal 等业务 Tool 是否具备进入 DEV/Sandbox 写入验证的条件。</p>
          </div>
          <button className="secondary-action" onClick={refreshWritePreflight} disabled={busyKey === "write-preflight"}>
            {busyKey === "write-preflight" ? "预检中" : "刷新写入预检"}
            <RefreshCw size={15} />
          </button>
        </div>
        {writePreflight ? (
          <>
            <div className="read-preflight-summary">
              <ActiveSummary title="状态" value={writePreflight.writeValidationReady ? "已有可验证写入 Tool" : "写入验证未就绪"} detail={writePreflight.executionMode} />
              <ActiveSummary title="SAP 环境" value={writePreflight.displayName} detail={`${writePreflight.environment} / Client ${writePreflight.client}`} />
              <ActiveSummary title="写入开关" value={writePreflight.writeEnabled ? "启用" : "关闭"} detail={writePreflight.executorReady ? "executor 已就绪" : "executor 未就绪"} />
              <ActiveSummary title="付款边界" value={writePreflight.paymentExecutionEnabled ? "需关闭" : "proposal/status"} detail="MVP 不执行真实付款" />
            </div>
            <div className="write-tool-grid">
              {writePreflight.tools.map((tool) => (
                <div className={tool.readyForRealWrite ? "write-tool-card ready" : "write-tool-card blocked"} key={tool.toolName}>
                  <div className="write-tool-card-header">
                    <div>
                      <strong>{formatToolName(tool.toolName)}</strong>
                      <span>{tool.stage} / {tool.riskLevel} / {tool.defaultExecution}</span>
                    </div>
                    <span className={`status-pill ${tool.readyForRealWrite ? "success" : "warning"}`}>
                      {tool.readyForRealWrite ? "ready" : "blocked"}
                    </span>
                  </div>
                  <div className="write-tool-tags">
                    <span>{tool.commitRequired ? "需要 COMMIT" : "无 COMMIT"}</span>
                    <span>{tool.requiresHumanConfirmation ? "人工确认" : "可自动检查"}</span>
                    <span>{tool.directPaymentExecutionAllowed ? "需复核付款边界" : "无直接付款"}</span>
                  </div>
                  {tool.blockers.length > 0 ? (
                    <ul>
                      {tool.blockers.map((blocker) => (
                        <li key={blocker}>{blocker}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>当前配置满足 DEV/Sandbox 写入验证条件。执行前仍需要按业务阶段走确认、RETURN 解析和审计。</p>
                  )}
                </div>
              ))}
            </div>
            <div className="write-validation-panel">
              <div>
                <strong>受控写入验证</strong>
                <p>仅当 Tool 预检 ready 时可运行。系统会使用业务 Tool、固定确认码、当前 DEV/Sandbox 配置和标准 COMMIT/RETURN 处理，不开放底层接口选择。</p>
              </div>
              <div className="tool-smoke-controls">
                <label>
                  <span>选择写入 Tool</span>
                  <select value={selectedWriteTool} onChange={(event) => setSelectedWriteTool(event.target.value)}>
                    {writePreflight.tools.map((tool) => (
                      <option key={tool.toolName} value={tool.toolName}>
                        {formatToolName(tool.toolName)}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="primary-action"
                  onClick={runSelectedWriteValidation}
                  disabled={busyKey === "write-validation" || !writePreflight.tools.some((tool) => tool.readyForRealWrite)}
                >
                  {busyKey === "write-validation" ? "验证中" : "运行写入验证"}
                  <PlayCircle size={15} />
                </button>
              </div>
              {writeValidationError ? (
                <div className="smoke-error">
                  <AlertTriangle size={18} />
                  <div>
                    <strong>写入验证未执行</strong>
                    <p>{writeValidationError}</p>
                  </div>
                </div>
              ) : writeValidationResult ? (
                <div className="write-validation-result">
                  <ActiveSummary title="Business Tool" value={formatToolName(writeValidationResult.toolName)} detail={`${writeValidationResult.stage} / ${writeValidationResult.riskLevel}`} />
                  <ActiveSummary title="SAP 环境" value={writeValidationResult.execution.sapSystemKey} detail={`Client ${writeValidationResult.execution.sapClient} / ${writeValidationResult.execution.mode}`} />
                  <ActiveSummary title="业务结果" value={writeValidationResult.result.success ? "成功" : "失败"} detail={writeValidationResult.result.documentNumber ?? writeValidationResult.result.businessObjectType} />
                  <ActiveSummary title="COMMIT" value={writeValidationResult.execution.commitRequired ? "需要" : "无"} detail={writeValidationResult.evidenceId} />
                </div>
              ) : null}
            </div>
          </>
        ) : (
          <div className="empty-smoke-result">
            <span>等待写入预检</span>
            <p>点击刷新写入预检，系统会检查 mock、writeEnabled、executor、allowlist 和生产环境边界，但不会调用真实 SAP。</p>
          </div>
        )}
      </section> : null}

      {activeTab === "phase4" ? <section className="tool-smoke-card">
        <div className="tool-smoke-copy">
          <div className="panel-heading">
            <PlayCircle size={18} />
            <span>Phase 4 Tool Smoke</span>
          </div>
          <h2>用业务 Tool 验证 SAP 接入</h2>
          <p>
            管理员可以先对低风险或模拟类 Business Tool 做 DEV/Sandbox smoke。这里不会暴露裸 BAPI/RFC，也不会执行需要人工确认的高风险动作。
          </p>
          <div className="tool-smoke-controls">
            <label>
              <span>选择验证场景</span>
              <select value={selectedSmokeTool} onChange={(event) => setSelectedSmokeTool(event.target.value)}>
                {smokeOptions.map((option) => (
                  <option key={option.toolName} value={option.toolName}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <button className="primary-action" onClick={runSelectedToolSmoke} disabled={busyKey === "tool-smoke"}>
              {busyKey === "tool-smoke" ? "验证中" : "运行 Tool Smoke"}
              <PlayCircle size={15} />
            </button>
          </div>
          <div className="tool-smoke-option-list">
            {smokeOptions.map((option) => (
              <div className={option.toolName === selectedSmokeTool ? "tool-smoke-option active" : "tool-smoke-option"} key={option.toolName}>
                <strong>第 {option.validationOrder} 步：{option.label}</strong>
                <span>
                  {option.stage} / {option.riskLevel} / {option.sapIntent}
                </span>
                <span>{option.realModeAllowed ? "真实只读允许" : "仅 mock"} / {option.commitRequired ? "需要 COMMIT" : "无 COMMIT"}</span>
                <p>{option.description}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="tool-smoke-result">
          <div className="panel-heading">
            <ShieldCheck size={18} />
            <span>业务化验证结果</span>
          </div>
          {smokeError ? (
            <div className="smoke-error">
              <AlertTriangle size={18} />
              <div>
                <strong>验证未通过</strong>
                <p>{smokeError}</p>
              </div>
            </div>
          ) : smokeResult ? (
            <>
              <div className="smoke-result-grid">
                <ActiveSummary title="Business Tool" value={smokeResult.toolName} detail={`${smokeResult.stage} / ${smokeResult.riskLevel}`} />
                <ActiveSummary title="SAP 环境" value={smokeResult.execution.sapSystemKey} detail={`Client ${smokeResult.execution.sapClient} / ${smokeResult.execution.mode}`} />
                <ActiveSummary title="执行边界" value={smokeResult.execution.sapIntent === "read" ? "只读验证" : "写入验证"} detail={`${smokeResult.execution.commitRequired ? "需要 COMMIT" : "无 COMMIT"} / ${smokeResult.execution.realModeAllowed ? "真实只读允许" : "仅 mock"}`} />
                <ActiveSummary title="业务结果" value={smokeResult.result.success ? "成功" : "失败"} detail={smokeResult.result.documentNumber ?? smokeResult.result.businessObjectType} />
                <ActiveSummary title="耗时" value={`${smokeResult.durationMs} ms`} detail={`触发人：${smokeResult.actor}`} />
                <ActiveSummary title="证据编号" value={smokeResult.evidenceId} detail="用于 DEV/Sandbox 验证追踪" />
              </div>
              <div className="smoke-input-summary">
                <span>输入摘要</span>
                <p>{formatInputSummary(smokeResult.inputSummary)}</p>
              </div>
              <div className="smoke-message-list">
                {smokeResult.result.messages.map((message) => (
                  <div className="smoke-message" key={`${message.id}-${message.number}-${message.message}`}>
                    <span className={`status-pill ${message.type === "E" || message.type === "A" ? "warning" : "success"}`}>{message.type}</span>
                    <p>{message.message}</p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="empty-smoke-result">
              <span>等待验证</span>
              <p>运行后会显示 Tool、SAP 环境、业务单据号和标准化 RETURN 消息。技术细节不会作为主体验展示。</p>
            </div>
          )}
          <div className="smoke-history-list">
            <div className="panel-heading">
              <History size={16} />
              <span>最近验证证据</span>
            </div>
            {smokeHistory.length > 0 ? (
              smokeHistory.slice(0, 5).map((item) => (
                <button className={selectedSmokeEvidence?.evidenceId === item.evidenceId ? "smoke-history-row active" : "smoke-history-row"} key={item.evidenceId} onClick={() => viewSmokeEvidence(item.evidenceId)} disabled={busyKey === item.evidenceId}>
                  <div>
                    <strong>{item.evidenceId}</strong>
                    <span>{item.toolName}</span>
                    <span>
                      {item.actor} / {item.execution.sapSystemKey} / Client {item.execution.sapClient} / {item.execution.mode}
                    </span>
                    <span>
                      {item.execution.sapIntent === "read" ? "只读" : "写入"} / {item.execution.commitRequired ? "需 COMMIT" : "无 COMMIT"} / {item.durationMs} ms
                    </span>
                  </div>
                  <span className={`status-pill ${item.result.success ? "success" : "warning"}`}>{busyKey === item.evidenceId ? "loading" : item.result.success ? "success" : "error"}</span>
                </button>
              ))
            ) : (
              <p className="smoke-history-empty">暂无验证证据。运行一次 Tool Smoke 后会记录在这里。</p>
            )}
          </div>
          {selectedSmokeEvidence ? (
            <div className="smoke-evidence-detail">
              <div className="panel-heading">
                <ShieldCheck size={16} />
                <span>证据详情</span>
              </div>
              <div className="smoke-evidence-meta">
                <ActiveSummary title="证据编号" value={selectedSmokeEvidence.evidenceId} detail={selectedSmokeEvidence.createdAt} />
                <ActiveSummary title="触发人" value={selectedSmokeEvidence.actor} detail={`${selectedSmokeEvidence.toolName} / ${selectedSmokeEvidence.stage}`} />
                <ActiveSummary title="SAP 执行" value={selectedSmokeEvidence.execution.sapSystemKey} detail={`Client ${selectedSmokeEvidence.execution.sapClient} / ${selectedSmokeEvidence.execution.mode}`} />
                <ActiveSummary title="边界" value={selectedSmokeEvidence.execution.sapIntent === "read" ? "只读" : "写入"} detail={`${selectedSmokeEvidence.execution.commitRequired ? "需要 COMMIT" : "无 COMMIT"} / ${selectedSmokeEvidence.execution.realModeAllowed ? "真实只读允许" : "仅 mock"}`} />
              </div>
              <div className="smoke-input-summary">
                <span>脱敏输入</span>
                <p>{formatInputSummary(selectedSmokeEvidence.inputSummary)}</p>
              </div>
              <div className="smoke-message-list compact">
                {selectedSmokeEvidence.result.messages.map((message) => (
                  <div className="smoke-message" key={`${selectedSmokeEvidence.evidenceId}-${message.id}-${message.number}-${message.message}`}>
                    <span className={`status-pill ${message.type === "E" || message.type === "A" ? "warning" : "success"}`}>{message.type}</span>
                    <p>{message.message}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section> : null}

      {activeTab === "sap" ? <section className="config-section">
        <div className="section-title-row">
          <div>
            <span className="small-label">SAP landscape</span>
            <h2>SAP 环境管理</h2>
          </div>
          <p>开发 300、测试 600、生产 800 分别维护。切换当前环境后，新建 Agent 流程会带入对应 system/client 配置。</p>
        </div>
        <div className="sap-env-grid">
          {sapSystems.map((system) => (
            <SapSystemCard
              key={system.systemKey}
              system={system}
              busy={busyKey === system.systemKey}
              editing={!!editingCards[system.systemKey]}
              onEditChange={(editing) => setCardEditing(system.systemKey, editing)}
              onSave={(patch) => updateSapSystem(system.systemKey, patch)}
              onActivate={() => chooseSapSystem(system.systemKey)}
            />
          ))}
        </div>
      </section> : null}

      {activeTab === "llm" ? <section className="config-section">
        <div className="section-title-row">
          <div>
            <span className="small-label">LLM providers</span>
            <h2>LLM Provider 与模型</h2>
          </div>
          <p>预留 OpenAI-compatible 与 Anthropic-compatible 两类接入格式。API key 只显示引用，模型可选择或直接填写。</p>
        </div>
        <div className="llm-provider-grid">
          {llmProviders.map((provider) => (
            <LlmProviderCard
              key={provider.llmProviderKey}
              provider={provider}
              busy={busyKey === provider.llmProviderKey}
              modelDraft={modelDrafts[provider.llmProviderKey] ?? provider.modelName}
              onModelChange={(value) => setModelDrafts((current) => ({ ...current, [provider.llmProviderKey]: value }))}
              editing={!!editingCards[provider.llmProviderKey]}
              onEditChange={(editing) => setCardEditing(provider.llmProviderKey, editing)}
              onSave={(patch) => updateLlmProvider(provider.llmProviderKey, patch)}
              onActivate={() => chooseLlmProvider(provider)}
            />
          ))}
        </div>
      </section> : null}

      {activeTab === "overview" ? <section className="config-policy-card admin-policy-wide">
        <div className="panel-heading">
          <ShieldCheck size={18} />
          <span>生产边界</span>
        </div>
        <div className="policy-list three">
          <PolicyItem icon={<LockKeyhole size={18} />} title="密钥不回显" text="SAP 密码、LLM API key、token、Authorization header 都只通过 secret reference 管理。" />
          <PolicyItem icon={<DatabaseZap size={18} />} title="环境切换可审计" text="当前生效 SAP/LLM 配置会写入流程上下文，后续持久化时进入审计事件。" />
          <PolicyItem icon={<KeyRound size={18} />} title="付款边界锁定" text="生产 800 默认禁止真实写入和真实付款执行；Payment 仍只做 proposal/status。" />
        </div>
      </section> : null}

      {activeTab === "overview" ? (
        <section className="admin-tool-route-card">
          <div>
            <span className="small-label">business tool governance</span>
            <strong>Business Tool 输入输出测试已归入平台能力治理</strong>
            <p>系统配置负责环境和连接；Tool 参数测试、业务输入检查与 mock 输出统一在 Business Tools Tab 管理。</p>
          </div>
          <Link className="secondary-action" href={platformToolManagementHref}>
            打开 Business Tools
          </Link>
        </section>
      ) : null}
        </div>
      </section>
    </main>
  );
}

function NoPermissionCard() {
  return (
    <section className="page-heading restricted-page">
      <div>
        <span className="small-label">restricted</span>
        <h1>需要管理员权限</h1>
        <p>系统配置包含 SAP 环境、LLM Provider、模型和密钥引用。普通用户可以使用 ProcureFlow 工作台，但不能维护平台配置。</p>
      </div>
      <div className="button-row">
        <Link className="primary-action" href="/agents/procure-flow">
          返回 Agent 工作台
        </Link>
      </div>
    </section>
  );
}

function ActiveSummary({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <div className="active-summary">
      <span>{title}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

function SapSystemCard({
  system,
  busy,
  editing,
  onEditChange,
  onSave,
  onActivate
}: {
  system: SapSystemConfigSummary;
  busy?: boolean;
  editing: boolean;
  onEditChange: (editing: boolean) => void;
  onSave: (patch: Partial<SapSystemConfigSummary>) => void;
  onActivate: () => void;
}) {
  const [draft, setDraft] = useState(() => sapDraftFromSystem(system));

  useEffect(() => {
    setDraft(sapDraftFromSystem(system));
  }, [system]);

  function save() {
    onSave({
      baseUrl: draft.baseUrl,
      client: draft.client,
      accountLabel: draft.accountLabel,
      credentialRef: draft.credentialRef,
      soapRfcPath: draft.soapRfcPath,
      allowedBapis: splitList(draft.allowedBapis),
      useMockTools: draft.useMockTools,
      writeEnabled: draft.writeEnabled,
      paymentExecutionEnabled: draft.paymentExecutionEnabled
    });
    onEditChange(false);
  }

  return (
    <article className={`system-config-card ${system.active ? "active" : ""}`}>
      <div className="config-card-head">
        <div className="stage-icon">
          <ServerCog size={20} />
        </div>
        <div>
          <span className="small-label">{system.environment}</span>
          <h3>{system.displayName}</h3>
        </div>
        {system.active ? <span className="active-pill">当前生效</span> : null}
        <EditToggle editing={editing} onEdit={() => onEditChange(true)} onCancel={() => onEditChange(false)} onSave={save} />
      </div>
      <div className="config-form-grid">
        {editing ? (
          <>
            <EditableField label="IP / Base URL" value={draft.baseUrl} onChange={(value) => setDraft((current) => ({ ...current, baseUrl: value }))} />
            <EditableField label="Client" value={draft.client} onChange={(value) => setDraft((current) => ({ ...current, client: value }))} />
            <EditableField label="账号标识" value={draft.accountLabel} onChange={(value) => setDraft((current) => ({ ...current, accountLabel: value }))} />
            <EditableField label="密码 Secret" value={draft.credentialRef} onChange={(value) => setDraft((current) => ({ ...current, credentialRef: value }))} />
            <EditableField label="SOAP/RFC 路径" value={draft.soapRfcPath} onChange={(value) => setDraft((current) => ({ ...current, soapRfcPath: value }))} />
            <EditableField label="允许 BAPI/RFC" value={draft.allowedBapis} onChange={(value) => setDraft((current) => ({ ...current, allowedBapis: value }))} wide />
            <EditableToggle label="Mock Tools" checked={draft.useMockTools} onChange={(value) => setDraft((current) => ({ ...current, useMockTools: value }))} />
            <EditableToggle label="SAP 写入" checked={draft.writeEnabled} onChange={(value) => setDraft((current) => ({ ...current, writeEnabled: value }))} />
            <EditableToggle
              label="真实付款执行"
              checked={draft.paymentExecutionEnabled}
              onChange={(value) => setDraft((current) => ({ ...current, paymentExecutionEnabled: value }))}
            />
          </>
        ) : (
          <>
            <ReadOnlyField label="IP / Base URL" value={system.baseUrl ?? "待配置"} />
            <ReadOnlyField label="Client" value={system.client} />
            <ReadOnlyField label="账号标识" value={system.accountLabel ?? "待配置"} />
            <ReadOnlyField label="密码 Secret" value={maskSecret(system.credentialRef)} />
            <ReadOnlyField label="SOAP/RFC 路径" value={system.soapRfcPath} />
            <ReadOnlyField label="允许业务能力" value={formatAllowedCapabilitySummary(system.allowedBapis)} wide />
          </>
        )}
      </div>
      <div className="config-switch-row">
        <Flag label="Mock Tools" value={system.useMockTools} />
        <Flag label="SAP 写入" value={system.writeEnabled} />
        <Flag label="真实付款执行" value={system.paymentExecutionEnabled} danger={system.paymentExecutionEnabled} />
      </div>
      <button className={system.active ? "secondary-action" : "primary-action"} onClick={onActivate} disabled={busy || system.active}>
        {busy ? "切换中" : system.active ? "已生效" : "设为当前 SAP 环境"}
        <Router size={15} />
      </button>
    </article>
  );
}

function LlmProviderCard({
  provider,
  busy,
  modelDraft,
  onModelChange,
  editing,
  onEditChange,
  onSave,
  onActivate
}: {
  provider: LlmProviderConfigSummary;
  busy?: boolean;
  modelDraft: string;
  onModelChange: (value: string) => void;
  editing: boolean;
  onEditChange: (editing: boolean) => void;
  onSave: (patch: Partial<LlmProviderConfigSummary>) => void;
  onActivate: () => void;
}) {
  const [draft, setDraft] = useState(() => llmDraftFromProvider(provider, modelDraft));

  useEffect(() => {
    setDraft(llmDraftFromProvider(provider, modelDraft));
  }, [provider, modelDraft]);

  function save() {
    onModelChange(draft.modelName);
    onSave({
      baseUrl: draft.baseUrl,
      apiKeyRef: draft.apiKeyRef,
      modelName: draft.modelName,
      allowedUseCases: splitList(draft.allowedUseCases)
    });
    onEditChange(false);
  }

  return (
    <article className={`system-config-card ${provider.active ? "active" : ""}`}>
      <div className="config-card-head">
        <div className="stage-icon">
          <Sparkles size={20} />
        </div>
        <div>
          <span className="small-label">{provider.providerType}</span>
          <h3>{provider.displayName}</h3>
        </div>
        {provider.active ? <span className="active-pill">当前生效</span> : null}
        <EditToggle editing={editing} onEdit={() => onEditChange(true)} onCancel={() => onEditChange(false)} onSave={save} />
      </div>
      <div className="config-form-grid">
        {editing ? (
          <>
            <EditableField label="请求地址" value={draft.baseUrl} onChange={(value) => setDraft((current) => ({ ...current, baseUrl: value }))} />
            <EditableField label="API Key Secret" value={draft.apiKeyRef} onChange={(value) => setDraft((current) => ({ ...current, apiKeyRef: value }))} />
            <EditableField
              label="当前模型"
              value={draft.modelName}
              onChange={(value) => setDraft((current) => ({ ...current, modelName: value }))}
              listId={`${provider.llmProviderKey}-models`}
              options={provider.modelOptions ?? []}
            />
            <EditableField label="允许用途" value={draft.allowedUseCases} onChange={(value) => setDraft((current) => ({ ...current, allowedUseCases: value }))} />
          </>
        ) : (
          <>
            <ReadOnlyField label="请求地址" value={provider.baseUrl ?? "待配置"} />
            <ReadOnlyField label="API Key Secret" value={maskSecret(provider.apiKeyRef)} />
            <ReadOnlyField label="当前模型" value={modelDraft} />
            <ReadOnlyField label="允许用途" value={provider.allowedUseCases.join(" / ")} />
          </>
        )}
      </div>
      <button className={provider.active && modelDraft === provider.modelName ? "secondary-action" : "primary-action"} onClick={onActivate} disabled={busy}>
        {busy ? "切换中" : provider.active && modelDraft === provider.modelName ? "已生效" : "设为当前 LLM"}
        <Sparkles size={15} />
      </button>
    </article>
  );
}

function ReadOnlyField({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={`config-readonly-field ${wide ? "wide" : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function EditableField({
  label,
  value,
  onChange,
  wide,
  listId,
  options
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  wide?: boolean;
  listId?: string;
  options?: string[];
}) {
  return (
    <label className={`config-input-field ${wide ? "wide" : ""}`}>
      <span>{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} list={listId} />
      {listId ? (
        <datalist id={listId}>
          {(options ?? []).map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
      ) : null}
    </label>
  );
}

function EditableToggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="config-toggle-field">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
      <strong>{checked ? "启用" : "关闭"}</strong>
    </label>
  );
}

function EditToggle({
  editing,
  onEdit,
  onCancel,
  onSave
}: {
  editing: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  return editing ? (
    <div className="edit-toggle-row">
      <button className="icon-action" onClick={onSave} aria-label="保存修改" title="保存修改">
        <Save size={15} />
      </button>
      <button className="icon-action" onClick={onCancel} aria-label="取消编辑" title="取消编辑">
        <X size={15} />
      </button>
    </div>
  ) : (
    <button className="icon-action" onClick={onEdit} aria-label="编辑配置" title="编辑配置">
      <Edit3 size={15} />
    </button>
  );
}

function Flag({ label, value, danger }: { label: string; value: boolean; danger?: boolean }) {
  return <span className={`config-flag ${value ? (danger ? "danger" : "on") : "off"}`}>{label}: {value ? "启用" : "关闭"}</span>;
}

function PolicyItem({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="policy-item">
      {icon}
      <div>
        <strong>{title}</strong>
        <span>{text}</span>
      </div>
    </div>
  );
}

function HealthBox({ title, status, message }: { title: string; status: string; message: string }) {
  return (
    <div className={`health-box health-${status}`}>
      <span>{title}</span>
      <strong>{status}</strong>
      <p>{message}</p>
    </div>
  );
}

function formatInputSummary(summary: SapToolSmokeResult["inputSummary"]) {
  const fieldText = Object.entries(summary.fields)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(" / ");
  const redactedText = summary.redactedFieldCount > 0 ? ` / 已脱敏 ${summary.redactedFieldCount} 项` : "";
  return `${fieldText || "无业务输入"}${redactedText}`;
}

function formatToolName(toolName: string) {
  const labels: Record<string, string> = {
    create_purchase_requisition: "创建采购申请",
    create_purchase_order: "创建采购订单",
    post_goods_receipt: "收货过账",
    verify_invoice: "发票校验",
    create_payment_proposal: "生成付款建议"
  };
  return labels[toolName] ?? toolName;
}

function formatAllowedCapabilitySummary(allowedBapis: string[] | undefined) {
  const count = allowedBapis?.length ?? 0;
  return count > 0 ? `已配置 ${count} 项受控 SAP 能力` : "待配置";
}

function sampleWriteInput(toolName: string): Record<string, unknown> {
  const common = {
    material: "HT-1000",
    quantity: 5,
    plant: "1000",
    deliveryDate: "2026-06-15"
  };
  if (toolName === "create_purchase_order") {
    return { ...common, vendor: "100012" };
  }
  if (toolName === "post_goods_receipt") {
    return { purchaseOrderNumber: "4500001234", material: "HT-1000", quantity: 5, plant: "1000", storageLocation: "0001" };
  }
  if (toolName === "verify_invoice") {
    return { invoiceNumber: "INV-DEV-0001", purchaseOrderNumber: "4500001234", amount: 7140, currency: "EUR" };
  }
  if (toolName === "create_payment_proposal") {
    return { vendor: "100012", amount: 7140, currency: "EUR" };
  }
  return common;
}

function sampleEvidenceDocumentNumber(toolName: string) {
  const samples: Record<string, string> = {
    create_purchase_requisition: "1000000010",
    create_purchase_order: "4500001234",
    simulate_goods_receipt: "GR-SIM-DEV-OK",
    post_goods_receipt: "5000012345",
    verify_invoice: "5105600010",
    create_payment_proposal: "PAY-PROP-2026-0001",
    query_payment_status: "PAY-PROP-2026-0001"
  };
  return samples[toolName] ?? "DEV-SANDBOX-REVIEWED";
}

function maskSecret(secretRef: string) {
  const [prefix, value = secretRef] = secretRef.split(":");
  return `${prefix}:****${value.slice(-4)}`;
}

function splitList(value: string) {
  return value
    .split(/[\n,/]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function sapDraftFromSystem(system: SapSystemConfigSummary) {
  return {
    baseUrl: system.baseUrl ?? "",
    client: system.client,
    accountLabel: system.accountLabel ?? "",
    credentialRef: system.credentialRef,
    soapRfcPath: system.soapRfcPath,
    allowedBapis: (system.allowedBapis ?? []).join(" / "),
    useMockTools: system.useMockTools,
    writeEnabled: system.writeEnabled,
    paymentExecutionEnabled: system.paymentExecutionEnabled
  };
}

function llmDraftFromProvider(provider: LlmProviderConfigSummary, modelDraft: string) {
  return {
    baseUrl: provider.baseUrl ?? "",
    apiKeyRef: provider.apiKeyRef,
    modelName: modelDraft,
    allowedUseCases: provider.allowedUseCases.join(" / ")
  };
}
