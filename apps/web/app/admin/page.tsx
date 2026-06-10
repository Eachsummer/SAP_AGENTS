"use client";

import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  DatabaseZap,
  Edit3,
  KeyRound,
  LockKeyhole,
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
import { seedPlatformConfig } from "../lib/platform-config-data";
import { activateLlmProvider, activateSapSystem, getPlatformConfig, testPlatformConnections } from "../lib/platform-api";
import "../portal.css";

type ConnectionHealth = Awaited<ReturnType<typeof testPlatformConnections>>;

export default function AdminPage() {
  const [config, setConfig] = useState<PlatformConfigSummary>(seedPlatformConfig);
  const [health, setHealth] = useState<ConnectionHealth | null>(null);
  const [notice, setNotice] = useState("配置以 masked value 和 secret reference 方式展示，不显示真实密码或 API key。");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [modelDrafts, setModelDrafts] = useState<Record<string, string>>({});
  const [editingCards, setEditingCards] = useState<Record<string, boolean>>({});

  useEffect(() => {
    getPlatformConfig()
      .then((summary) => {
        setConfig(summary);
        setNotice("已从 /platform-config 读取系统配置中心摘要。");
      })
      .catch(() => setNotice("API 暂不可用，当前展示本地 mock 配置中心。"));
  }, []);

  const sapSystems = useMemo(() => config.sapSystems ?? [config.sapSystem], [config]);
  const llmProviders = useMemo(() => config.llmProviders ?? [config.llmProvider], [config]);

  async function runConnectionTest() {
    setBusyKey("health");
    try {
      const result = await testPlatformConnections();
      setHealth(result);
      setNotice("连接检查完成：本轮只验证配置摘要和 mock health，不使用真实凭证。");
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

  async function chooseSapSystem(systemKey: string) {
    setBusyKey(systemKey);
    try {
      const summary = await activateSapSystem(systemKey);
      setConfig(summary);
      setNotice(`当前生效 SAP 环境已切换为 ${summary.sapSystem.displayName}。`);
    } catch {
      const nextSystems = sapSystems.map((system) => ({ ...system, active: system.systemKey === systemKey }));
      const nextActive = nextSystems.find((system) => system.active) ?? config.sapSystem;
      setConfig({ ...config, sapSystem: nextActive, activeSapSystemKey: systemKey, sapSystems: nextSystems });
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

  function setCardEditing(key: string, editing: boolean) {
    setEditingCards((current) => ({ ...current, [key]: editing }));
  }

  function updateSapSystem(systemKey: string, patch: Partial<SapSystemConfigSummary>) {
    const nextSystems = sapSystems.map((system) => (system.systemKey === systemKey ? { ...system, ...patch } : system));
    const nextActive = nextSystems.find((system) => system.systemKey === config.sapSystem.systemKey) ?? config.sapSystem;
    setConfig({ ...config, sapSystem: nextActive, sapSystems: nextSystems });
    setNotice("SAP 配置已在当前页面更新；真实保存将在后续 PATCH + secret manager 接入时落地。");
  }

  function updateLlmProvider(providerKey: string, patch: Partial<LlmProviderConfigSummary>) {
    const nextProviders = llmProviders.map((provider) => (provider.llmProviderKey === providerKey ? { ...provider, ...patch } : provider));
    const nextActive = nextProviders.find((provider) => provider.llmProviderKey === config.llmProvider.llmProviderKey) ?? config.llmProvider;
    setConfig({ ...config, llmProvider: nextActive, llmProviders: nextProviders });
    setNotice("LLM 配置已在当前页面更新；API key 仍只按 secret reference 管理。");
  }

  return (
    <main className="portal-shell">
      <PlatformTopbar section="系统配置" />
      <section className="page-heading">
        <div>
          <h1>平台系统配置中心</h1>
          <p>SAP 环境、LLM Provider、模型和密钥引用都在这里维护。生产凭证只进入 secret 管理，不在页面或 API 响应中回显明文。</p>
        </div>
        <div className="button-row">
          <button className="primary-action" onClick={runConnectionTest} disabled={busyKey === "health"}>
            {busyKey === "health" ? "检查中" : "测试当前连接摘要"}
            <RefreshCw size={16} />
          </button>
          <Link className="secondary-action" href="/">
            返回工作台
          </Link>
        </div>
      </section>

      <section className="admin-control-grid">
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

        <section className="connection-card">
          <div className="panel-heading">
            <Activity size={18} />
            <span>连接检查结果</span>
          </div>
          <p>{notice}</p>
          <div className="connection-grid">
            <HealthBox title="SAP" status={health?.sapSystem.status ?? config.sapSystem.lastHealthCheckStatus} message={health?.sapSystem.message ?? "等待连接检查"} />
            <HealthBox title="LLM" status={health?.llmProvider.status ?? config.llmProvider.lastHealthCheckStatus} message={health?.llmProvider.message ?? "等待连接检查"} />
          </div>
        </section>
      </section>

      <section className="config-section">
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
      </section>

      <section className="config-section">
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
      </section>

      <section className="config-policy-card admin-policy-wide">
        <div className="panel-heading">
          <ShieldCheck size={18} />
          <span>生产边界</span>
        </div>
        <div className="policy-list three">
          <PolicyItem icon={<LockKeyhole size={18} />} title="密钥不回显" text="SAP 密码、LLM API key、token、Authorization header 都只通过 secret reference 管理。" />
          <PolicyItem icon={<DatabaseZap size={18} />} title="环境切换可审计" text="当前生效 SAP/LLM 配置会写入流程上下文，后续持久化时进入审计事件。" />
          <PolicyItem icon={<KeyRound size={18} />} title="付款边界锁定" text="生产 800 默认禁止真实写入和真实付款执行；Payment 仍只做 proposal/status。" />
        </div>
      </section>
    </main>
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
      allowedBapis: splitList(draft.allowedBapis)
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
          </>
        ) : (
          <>
            <ReadOnlyField label="IP / Base URL" value={system.baseUrl ?? "待配置"} />
            <ReadOnlyField label="Client" value={system.client} />
            <ReadOnlyField label="账号标识" value={system.accountLabel ?? "待配置"} />
            <ReadOnlyField label="密码 Secret" value={maskSecret(system.credentialRef)} />
            <ReadOnlyField label="SOAP/RFC 路径" value={system.soapRfcPath} />
            <ReadOnlyField label="允许 BAPI/RFC" value={(system.allowedBapis ?? []).join(" / ") || "待配置"} wide />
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
    allowedBapis: (system.allowedBapis ?? []).join(" / ")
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
