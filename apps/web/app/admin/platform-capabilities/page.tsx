"use client";

import Link from "next/link";
import {
  Bot,
  BrainCircuit,
  Braces,
  Boxes,
  CheckCircle2,
  ChevronRight,
  Database,
  LockKeyhole,
  Network,
  Play,
  RotateCcw,
  ShieldCheck,
  Wrench
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import type { PlatformCapabilitiesSummary } from "@sap-agents/shared";
import { PlatformTopbar } from "../../components/platform-shell";
import { getStoredSession, isAdminSession } from "../../lib/auth-client";
import { getPlatformCapabilities, listSapToolIoTestOptions, runSapToolIoTest } from "../../lib/platform-api";
import { seedPlatformCapabilities } from "../../lib/platform-capabilities-data";
import { buildToolIoCards, formatToolInput, parseToolInput } from "../../lib/platform-tool-io-view";
import "../../portal.css";

type ToolIoTestResult = Awaited<ReturnType<typeof runSapToolIoTest>>;
type ToolIoTestOption = Awaited<ReturnType<typeof listSapToolIoTestOptions>>[number];
type CapabilityTab = "agents" | "skills" | "memory" | "mcp" | "tools";
type EditorMode = "fields" | "json";

const tabs: Array<{ id: CapabilityTab; label: string; icon: ReactNode }> = [
  { id: "agents", label: "Agent Registry", icon: <Bot size={17} /> },
  { id: "skills", label: "Skill Registry", icon: <BrainCircuit size={17} /> },
  { id: "memory", label: "Memory Policy", icon: <Database size={17} /> },
  { id: "mcp", label: "MCP Adapter", icon: <Network size={17} /> },
  { id: "tools", label: "Business Tools", icon: <Wrench size={17} /> }
];

export default function PlatformCapabilitiesPage() {
  const [summary, setSummary] = useState<PlatformCapabilitiesSummary>(seedPlatformCapabilities);
  const [notice, setNotice] = useState("平台能力治理页不执行真实 SAP。Tool 测试只做 mock IO，不暴露底层接口或密钥。");
  const [apiStatus, setApiStatus] = useState<"loading" | "live" | "fallback">("loading");
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState<CapabilityTab>("tools");
  const [toolIoOptions, setToolIoOptions] = useState<ToolIoTestOption[]>([]);
  const [selectedToolName, setSelectedToolName] = useState("create_purchase_requisition");
  const [toolDrafts, setToolDrafts] = useState<Record<string, string>>({});
  const [editorMode, setEditorMode] = useState<EditorMode>("fields");
  const [testingToolName, setTestingToolName] = useState<string | null>(null);
  const [toolIoResults, setToolIoResults] = useState<Record<string, ToolIoTestResult>>({});
  const [toolIoErrors, setToolIoErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const session = getStoredSession();
    setIsAdmin(isAdminSession(session));
    if (!isAdminSession(session)) {
      setApiStatus("fallback");
      setNotice("当前角色无权查看平台能力治理。请使用管理员账号登录。");
      return;
    }
    getPlatformCapabilities()
      .then((nextSummary) => {
        setSummary(nextSummary);
        setApiStatus("live");
        setNotice("已从 /platform-capabilities 读取平台能力治理摘要。");
      })
      .catch(() => {
        setApiStatus("fallback");
        setNotice("API 暂不可用，当前展示本地 seed 平台能力治理摘要。");
      });
    listSapToolIoTestOptions()
      .then((items) => {
        setToolIoOptions(items);
        setToolDrafts(Object.fromEntries(items.map((item) => [item.toolName, formatToolInput(item.sampleInput)])));
        if (items[0]) setSelectedToolName(items[0].toolName);
      })
      .catch(() => setToolIoOptions([]));
  }, []);

  const highRiskTools = useMemo(() => summary.businessTools.filter((tool) => tool.riskLevel === "high"), [summary.businessTools]);
  const toolIoCards = useMemo(
    () =>
      buildToolIoCards({
        tools: summary.businessTools,
        options: toolIoOptions,
        results: toolIoResults,
        testingToolName
      }),
    [summary.businessTools, testingToolName, toolIoOptions, toolIoResults]
  );
  const selectedTool = toolIoCards.find((tool) => tool.toolName === selectedToolName) ?? toolIoCards[0];
  const selectedOption = toolIoOptions.find((option) => option.toolName === selectedTool?.toolName);
  const selectedDraft = selectedTool ? toolDrafts[selectedTool.toolName] ?? "{}" : "{}";
  const parsedDraft = parseToolInput(selectedDraft);
  const selectedResult = selectedTool ? toolIoResults[selectedTool.toolName] : undefined;
  const selectedError = selectedTool ? toolIoErrors[selectedTool.toolName] : undefined;

  function selectTool(toolName: string) {
    setSelectedToolName(toolName);
    setEditorMode("fields");
  }

  function updateToolDraft(toolName: string, value: string) {
    setToolDrafts((current) => ({ ...current, [toolName]: value }));
    setToolIoErrors((current) => ({ ...current, [toolName]: "" }));
  }

  function updateField(key: string, value: string, originalValue: unknown) {
    if (!selectedTool || !parsedDraft.ok) return;
    const next = {
      ...parsedDraft.value,
      [key]: typeof originalValue === "number" && value.trim() !== "" ? Number(value) : value
    };
    updateToolDraft(selectedTool.toolName, formatToolInput(next));
  }

  function resetSelectedTool() {
    if (!selectedTool || !selectedOption) return;
    updateToolDraft(selectedTool.toolName, formatToolInput(selectedOption.sampleInput));
    setToolIoResults((current) => {
      const next = { ...current };
      delete next[selectedTool.toolName];
      return next;
    });
  }

  async function testBusinessTool(toolName: string) {
    const option = toolIoOptions.find((item) => item.toolName === toolName);
    const parsed = parseToolInput(toolDrafts[toolName] ?? "{}");
    if (!option) {
      setToolIoErrors((current) => ({ ...current, [toolName]: "Tool IO 测试选项暂不可用，请确认 API 服务已启动。" }));
      return;
    }
    if (!parsed.ok) {
      setToolIoErrors((current) => ({ ...current, [toolName]: parsed.error }));
      return;
    }

    setTestingToolName(toolName);
    setToolIoErrors((current) => ({ ...current, [toolName]: "" }));
    try {
      const result = await runSapToolIoTest({ agentKey: option.agentKey, toolName: option.toolName, input: parsed.value });
      setToolIoResults((current) => ({ ...current, [toolName]: result }));
      setNotice(`已完成 ${option.label} 的 mock IO 测试：${result.check.ready ? "输入完整" : "输入缺字段"}。`);
      if (parsed.removedFieldCount) {
        setToolIoErrors((current) => ({ ...current, [toolName]: `已自动移除 ${parsed.removedFieldCount} 个敏感或不安全字段。` }));
      }
    } catch (error) {
      setToolIoErrors((current) => ({ ...current, [toolName]: error instanceof Error ? error.message : String(error) }));
      setNotice("Tool IO 测试未完成：请检查管理员权限和 API 服务。");
    } finally {
      setTestingToolName(null);
    }
  }

  if (!isAdmin) {
    return (
      <main className="portal-shell">
        <PlatformTopbar section="平台能力" />
        <section className="page-heading restricted-page">
          <div>
            <span className="small-label">restricted</span>
            <h1>需要管理员权限</h1>
            <p>Skill、Memory、MCP 和 Business Tool 边界属于平台治理能力。普通用户不会看到这些管理入口。</p>
          </div>
          <Link className="primary-action" href="/agents/procure-flow">返回 Agent 工作台</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="portal-shell">
      <PlatformTopbar section="平台能力" />
      <section className="page-heading">
        <div>
          <h1>平台能力治理</h1>
          <p>按能力域查看 Agent Runtime 的注册、策略和安全边界。Business Tool 测试固定走 mock IO，不调用真实 SAP。</p>
        </div>
        <div className="button-row">
          <Link className="secondary-action" href="/admin">返回系统配置</Link>
          <Link className="primary-action" href="/agents/procure-flow">查看 ProcureFlow</Link>
        </div>
      </section>

      <section className="capability-overview-grid">
        <CapabilityMetric icon={<Bot size={18} />} title="Agents" value={summary.overview.registeredAgents} detail="ProcureFlow active" />
        <CapabilityMetric icon={<BrainCircuit size={18} />} title="Skills" value={summary.overview.registeredSkills} detail="Prompt/schema/eval packages" />
        <CapabilityMetric icon={<Network size={18} />} title="MCP exposed" value={summary.overview.exposedMcpTools} detail="Safe descriptors only" />
        <CapabilityMetric icon={<Database size={18} />} title="Memory policy" value={summary.overview.memoryPolicyStatus} detail="LLM visibility controlled" />
        <CapabilityMetric icon={<ShieldCheck size={18} />} title="Tool boundary" value={summary.overview.businessToolBoundaryStatus} detail="Business actions only" />
      </section>

      <section className={`api-status-card ${apiStatus}`}>
        <div>
          <span className="small-label">governance source</span>
          <strong>{apiStatus === "live" ? "实时 API 摘要" : apiStatus === "loading" ? "正在读取平台 API" : "本地 seed fallback"}</strong>
        </div>
        <p>{notice}</p>
      </section>

      <section className="capability-tabs-shell">
        <div className="capability-tabs" role="tablist" aria-label="平台能力分类">
          {tabs.map((tab) => (
            <button
              aria-controls={`capability-panel-${tab.id}`}
              aria-selected={activeTab === tab.id}
              className={activeTab === tab.id ? "active" : ""}
              id={`capability-tab-${tab.id}`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              type="button"
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div aria-labelledby={`capability-tab-${activeTab}`} className="capability-tab-panel" id={`capability-panel-${activeTab}`} role="tabpanel">
          {activeTab === "agents" ? <AgentRegistryTab summary={summary} /> : null}
          {activeTab === "skills" ? <SkillRegistryTab summary={summary} /> : null}
          {activeTab === "memory" ? <MemoryPolicyTab summary={summary} /> : null}
          {activeTab === "mcp" ? <McpAdapterTab summary={summary} /> : null}
          {activeTab === "tools" ? (
            <BusinessToolsTab
              editorMode={editorMode}
              highRiskCount={highRiskTools.length}
              onEditorModeChange={setEditorMode}
              onFieldChange={updateField}
              onReset={resetSelectedTool}
              onRun={() => selectedTool && testBusinessTool(selectedTool.toolName)}
              onSelectTool={selectTool}
              onTextChange={(value) => selectedTool && updateToolDraft(selectedTool.toolName, value)}
              parsedDraft={parsedDraft}
              selectedDraft={selectedDraft}
              selectedError={selectedError}
              selectedResult={selectedResult}
              selectedTool={selectedTool}
              testingToolName={testingToolName}
              tools={toolIoCards}
            />
          ) : null}
        </div>
      </section>
    </main>
  );
}

function AgentRegistryTab({ summary }: { summary: PlatformCapabilitiesSummary }) {
  return (
    <TabSection icon={<Bot size={18} />} title="Agent Registry" note="业务 Agent 通过统一定义接入平台运行时。">
      <div className="capability-list">
        {summary.agents.map((agent) => (
          <article className="capability-card" key={agent.agentKey}>
            <div className="capability-card-head"><strong>{agent.displayName}</strong><span className="status-pill success">{agent.status}</span></div>
            <p>agentKey: <code>{agent.agentKey}</code> / default stage: <code>{agent.defaultStage}</code></p>
            <div className="token-list">{agent.stages.map((stage) => <span key={stage}>{stage}</span>)}</div>
            <small>Status model: {agent.statusModel.join(" -> ")}</small>
          </article>
        ))}
      </div>
    </TabSection>
  );
}

function SkillRegistryTab({ summary }: { summary: PlatformCapabilitiesSummary }) {
  return (
    <TabSection icon={<BrainCircuit size={18} />} title="Skill Registry" note="Skill 组织理解、解释和确认引导，不执行 SAP 写入。">
      <div className="capability-list capability-list-wide">
        {summary.skills.map((skill) => (
          <article className="capability-card" key={skill.skillKey}>
            <div className="capability-card-head"><strong>{skill.displayName}</strong><code>{skill.skillKey}</code></div>
            <p>{skill.description}</p>
            <div className="token-list business-tools">{skill.allowedTools.map((toolName) => <span key={toolName}>{toolName}</span>)}</div>
          </article>
        ))}
      </div>
    </TabSection>
  );
}

function MemoryPolicyTab({ summary }: { summary: PlatformCapabilitiesSummary }) {
  return (
    <TabSection icon={<Database size={18} />} title="Memory Policy" note="Memory 只提供受权限约束的上下文，不参与审批、权限或 COMMIT 决策。">
      <div className="memory-policy-list">
        {summary.memoryPolicies.map((policy) => (
          <div className="memory-policy-row" key={policy.type}>
            <div><strong>{policy.displayName}</strong><p>{policy.purpose}</p></div>
            <span className={`status-pill ${policy.visibility === "audit_only" ? "warning" : "success"}`}>{policy.visibility}</span>
          </div>
        ))}
      </div>
    </TabSection>
  );
}

function McpAdapterTab({ summary }: { summary: PlatformCapabilitiesSummary }) {
  return (
    <TabSection icon={<Network size={18} />} title="MCP Adapter" note="MCP 是协议适配层，只暴露经批准的业务能力和安全查询。">
      <div className="mcp-status-row">
        <CapabilityMetric icon={<Braces size={16} />} title="Client Adapter" value={summary.mcp.clientAdapterStatus} detail="External MCP tools" />
        <CapabilityMetric icon={<Boxes size={16} />} title="Server Adapter" value={summary.mcp.serverAdapterStatus} detail="Enterprise AI clients" />
      </div>
      <div className="capability-list compact">
        {summary.mcp.exposedTools.map((tool) => (
          <article className="capability-card" key={`${tool.source}-${tool.name}`}>
            <div className="capability-card-head"><strong>{tool.name}</strong><span>{tool.source}</span></div>
            <p>{tool.description}</p>
          </article>
        ))}
      </div>
      <div className="forbidden-strip">{summary.mcp.forbidden.map((item) => <span key={item}><LockKeyhole size={13} />{item}</span>)}</div>
    </TabSection>
  );
}

function BusinessToolsTab({
  editorMode,
  highRiskCount,
  onEditorModeChange,
  onFieldChange,
  onReset,
  onRun,
  onSelectTool,
  onTextChange,
  parsedDraft,
  selectedDraft,
  selectedError,
  selectedResult,
  selectedTool,
  testingToolName,
  tools
}: {
  editorMode: EditorMode;
  highRiskCount: number;
  onEditorModeChange: (mode: EditorMode) => void;
  onFieldChange: (key: string, value: string, originalValue: unknown) => void;
  onReset: () => void;
  onRun: () => void;
  onSelectTool: (toolName: string) => void;
  onTextChange: (value: string) => void;
  parsedDraft: ReturnType<typeof parseToolInput>;
  selectedDraft: string;
  selectedError?: string;
  selectedResult?: ToolIoTestResult;
  selectedTool?: ReturnType<typeof buildToolIoCards>[number];
  testingToolName: string | null;
  tools: ReturnType<typeof buildToolIoCards>;
}) {
  return (
    <div className="tool-workbench">
      <aside className="tool-workbench-list" aria-label="Business Tool 列表">
        <div className="tool-workbench-summary">
          <span><strong>{tools.length}</strong> 已注册</span>
          <span><strong>{highRiskCount}</strong> 高风险</span>
        </div>
        <div className="tool-selector-list">
          {tools.map((tool) => (
            <button
              aria-pressed={selectedTool?.toolName === tool.toolName}
              className={selectedTool?.toolName === tool.toolName ? "active" : ""}
              key={tool.toolName}
              onClick={() => onSelectTool(tool.toolName)}
              type="button"
            >
              <span><strong>{tool.toolName}</strong><small>{tool.stage} · {tool.riskLevel} · {tool.defaultExecution}</small></span>
              {tool.resultSummary ? <CheckCircle2 aria-label="已有测试结果" size={16} /> : <ChevronRight aria-hidden="true" size={16} />}
            </button>
          ))}
        </div>
      </aside>

      <section className="tool-test-workspace">
        {selectedTool ? (
          <>
            <header className="tool-test-header">
              <div>
                <span className="small-label">{selectedTool.stage} · {selectedTool.riskLevel} risk</span>
                <h2>{selectedTool.toolName}</h2>
                <p>{selectedTool.description}</p>
              </div>
              <div className="token-list">
                <span>{selectedTool.requiresConfirmationByDefault ? "默认人工确认" : "允许自动检查"}</span>
                <span>Mock IO</span>
              </div>
            </header>

            <div className="tool-editor-toolbar">
              <div className="segmented-control" aria-label="参数编辑模式">
                <button className={editorMode === "fields" ? "active" : ""} onClick={() => onEditorModeChange("fields")} type="button">字段</button>
                <button className={editorMode === "json" ? "active" : ""} onClick={() => onEditorModeChange("json")} type="button">JSON</button>
              </div>
              <button className="icon-text-button" onClick={onReset} type="button"><RotateCcw size={15} />恢复示例</button>
            </div>

            <div className="tool-parameter-editor">
              {editorMode === "fields" && parsedDraft.ok ? (
                <div className="tool-field-grid">
                  {Object.entries(parsedDraft.value).map(([key, value]) => (
                    <label key={key}>
                      <span>{key}</span>
                      <input
                        onChange={(event) => onFieldChange(key, event.target.value, value)}
                        type={typeof value === "number" ? "number" : "text"}
                        value={typeof value === "object" ? JSON.stringify(value) : String(value ?? "")}
                      />
                    </label>
                  ))}
                </div>
              ) : (
                <label className="tool-json-editor">
                  <span>Business Tool 输入 JSON</span>
                  <textarea onChange={(event) => onTextChange(event.target.value)} spellCheck={false} value={selectedDraft} />
                </label>
              )}
              {!parsedDraft.ok ? <p className="field-error" role="alert">{parsedDraft.error}</p> : null}
              {selectedError ? <p className="tool-inline-notice" role="status">{selectedError}</p> : null}
            </div>

            <div className="tool-run-row">
              <p>运行后仅返回该 Tool 的输入检查、mock 业务结果和标准化消息。</p>
              <button className="primary-action" disabled={!selectedTool.canTest || testingToolName === selectedTool.toolName || !parsedDraft.ok} onClick={onRun} type="button">
                <Play size={16} />{testingToolName === selectedTool.toolName ? "正在测试" : "运行当前 Tool"}
              </button>
            </div>

            <ToolResponse result={selectedResult} />
          </>
        ) : (
          <div className="tool-empty-state"><Wrench size={24} /><strong>Tool API 尚未就绪</strong><p>确认 API 服务启动后刷新页面。</p></div>
        )}
      </section>
    </div>
  );
}

function ToolResponse({ result }: { result?: ToolIoTestResult }) {
  if (!result) {
    return <div className="tool-response-empty"><Braces size={20} /><strong>等待当前 Tool 返回</strong><p>修改参数并运行后，结果只显示在当前 Tool 下。</p></div>;
  }
  return (
    <section className="tool-response" aria-live="polite">
      <div className="tool-response-heading">
        <div><span className="small-label">单接口返回</span><h3>{result.label}</h3></div>
        <span className={`status-pill ${result.check.ready && result.result?.success ? "success" : "warning"}`}>{result.executed ? (result.result?.success ? "成功" : "业务错误") : "未执行"}</span>
      </div>
      <div className="tool-response-metrics">
        <div><span>输入检查</span><strong>{result.check.ready ? "字段完整" : `缺少 ${result.check.missingFields.length} 项`}</strong></div>
        <div><span>业务对象</span><strong>{result.result?.businessObjectType ?? result.stage}</strong></div>
        <div><span>单据/建议编号</span><strong>{result.result?.documentNumber ?? "未生成"}</strong></div>
        <div><span>耗时</span><strong>{result.durationMs} ms</strong></div>
      </div>
      {result.check.missingFields.length ? <div className="tool-response-alert"><strong>缺少字段</strong><span>{result.check.missingFields.join("、")}</span></div> : null}
      {result.check.warnings.length ? <div className="tool-response-alert warning"><strong>检查提醒</strong><span>{result.check.warnings.join("；")}</span></div> : null}
      <div className="tool-response-columns">
        <div>
          <h4>返回消息</h4>
          <div className="return-message-list">
            {(result.result?.messages ?? []).map((message, index) => (
              <div key={`${message.id}-${message.number}-${index}`}><span>{message.type}</span><p>{message.message}</p></div>
            ))}
            {!result.result?.messages?.length ? <p>输入尚未通过检查，因此没有执行结果。</p> : null}
          </div>
        </div>
        <div>
          <h4>执行摘要</h4>
          <dl className="tool-execution-summary">
            <div><dt>模式</dt><dd>{result.execution.mode}</dd></div>
            <div><dt>SAP 环境</dt><dd>{result.execution.sapSystemKey} / Client {result.execution.sapClient}</dd></div>
            <div><dt>业务意图</dt><dd>{result.execution.sapIntent === "write" ? "写入型测试" : "只读型测试"}</dd></div>
            <div><dt>真实 SAP</dt><dd>{result.execution.realSapCalled ? "已调用" : "未调用"}</dd></div>
          </dl>
        </div>
      </div>
      <details className="tool-safe-response">
        <summary>查看安全响应对象</summary>
        <pre>{JSON.stringify(result, null, 2)}</pre>
      </details>
    </section>
  );
}

function TabSection({ icon, title, note, children }: { icon: ReactNode; title: string; note: string; children: ReactNode }) {
  return (
    <section className="governance-tab-section">
      <header><div className="panel-heading">{icon}<h2>{title}</h2></div><p>{note}</p></header>
      {children}
    </section>
  );
}

function CapabilityMetric({ icon, title, value, detail }: { icon: ReactNode; title: string; value: number | string; detail: string }) {
  return <div className="capability-metric">{icon}<span>{title}</span><strong>{value}</strong><small>{detail}</small></div>;
}
