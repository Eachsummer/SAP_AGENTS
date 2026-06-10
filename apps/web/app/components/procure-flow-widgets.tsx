import Link from "next/link";
import type { ComponentType } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Edit3,
  FileCheck2,
  FileText,
  PackageCheck,
  ReceiptText,
  Save,
  ShieldCheck,
  Sparkles,
  WalletCards
} from "lucide-react";
import type { ProcureFlowProcess, ProcureFlowStageName, ProcureFlowStatus } from "@sap-agents/shared";
import {
  getAiInsight,
  getCurrentTool,
  getDocumentNumber,
  getProcessCompletion,
  getStageDraftFields,
  procureFlowStages,
  stageMeta
} from "../lib/procure-flow-data";

const stageIcons: Record<ProcureFlowStageName, ComponentType<{ size?: number }>> = {
  PR: FileText,
  PO: FileCheck2,
  GR: PackageCheck,
  IV: ReceiptText,
  PAYMENT: WalletCards
};

export function StatusBadge({ status }: { status: ProcureFlowStatus | string }) {
  return <span className={`status-badge status-${status.toLowerCase()}`}>{status}</span>;
}

export function StageTimeline({ process }: { process: ProcureFlowProcess }) {
  return (
    <div className="timeline" aria-label="采购到付款流程状态">
      {procureFlowStages.map((stage) => {
        const Icon = stageIcons[stage];
        const status = process.stages[stage]?.status ?? "Collecting";
        return (
          <div className={`stage-step ${stage === process.currentStage ? "active" : ""} ${status === "Done" ? "done" : ""}`} key={stage}>
            <div className="stage-icon">
              <Icon size={18} />
            </div>
            <span>{stage}</span>
            <small>{stageMeta[stage].label}</small>
            <StatusBadge status={status} />
          </div>
        );
      })}
    </div>
  );
}

export function AiInsightPanel({ process }: { process: ProcureFlowProcess }) {
  const insight = getAiInsight(process);
  return (
    <section className="ai-insight-panel">
      <div className="panel-heading">
        <Sparkles size={18} />
        <span>AI 当前参与</span>
      </div>
      <div className="ai-insight-grid">
        <div>
          <span>AI 已完成</span>
          {insight.completed.map((item) => (
            <p key={item}>{item}</p>
          ))}
        </div>
        <div>
          <span>待用户处理</span>
          {insight.waitingForUser.map((item) => (
            <p key={item}>{item}</p>
          ))}
        </div>
        <div>
          <span>下一步建议</span>
          <p>{insight.nextAction}</p>
        </div>
      </div>
    </section>
  );
}

export function ProcessMetrics({ process }: { process: ProcureFlowProcess }) {
  const sapSystem = process.context.sapSystem as { systemKey?: string; client?: string; useMockTools?: boolean } | undefined;
  const llm = process.context.llmProvider as { modelName?: string } | undefined;
  return (
    <div className="status-grid">
      <div className="status-card">
        <span>当前阶段</span>
        <strong>{process.currentStage}</strong>
      </div>
      <div className="status-card">
        <span>流程状态</span>
        <strong>{process.currentStatus}</strong>
      </div>
      <div className="status-card">
        <span>完成度</span>
        <strong>{getProcessCompletion(process)}%</strong>
      </div>
      <div className="status-card">
        <span>SAP 系统</span>
        <strong>{sapSystem?.systemKey ?? "s4-dev-300"}</strong>
        <small>Client {sapSystem?.client ?? "300"} / Mock {sapSystem?.useMockTools === false ? "Off" : "On"}</small>
      </div>
      <div className="status-card">
        <span>LLM Provider</span>
        <strong>{llm?.modelName ?? "openai-compatible-model"}</strong>
        <small>API key 仅显示 secret ref</small>
      </div>
      <div className="status-card">
        <span>当前 Tool</span>
        <strong>{getCurrentTool(process)}</strong>
      </div>
    </div>
  );
}

export function DocumentStrip({ process }: { process: ProcureFlowProcess }) {
  return (
    <div className="document-strip five">
      <DocumentCard stage="PR" title="采购申请" number={getDocumentNumber(process, "PR")} />
      <DocumentCard stage="PO" title="采购订单" number={getDocumentNumber(process, "PO")} />
      <DocumentCard stage="GR" title="物料凭证" number={getDocumentNumber(process, "GR")} />
      <DocumentCard stage="IV" title="发票校验" number={getDocumentNumber(process, "IV")} />
      <DocumentCard stage="PAYMENT" title="付款建议" number={getDocumentNumber(process, "PAYMENT")} />
    </div>
  );
}

function DocumentCard({ stage, title, number }: { stage: ProcureFlowStageName; title: string; number?: string }) {
  const Icon = stageIcons[stage];
  return (
    <div className="document-card">
      <Icon size={18} />
      <span>{title}</span>
      <strong>{number ?? "待生成"}</strong>
    </div>
  );
}

export function ConfirmationPanel({
  process,
  busy,
  onConfirm,
  onAdvance,
  onUpdateStageInput
}: {
  process: ProcureFlowProcess;
  busy?: boolean;
  onConfirm?: () => void;
  onAdvance?: () => void;
  onUpdateStageInput?: (stage: ProcureFlowStageName, fields: Record<string, unknown>) => void;
}) {
  const stage = process.stages[process.currentStage];
  const waiting = process.currentStatus === "WaitingUser" && stage?.confirmation?.status === "pending";
  return (
    <aside className="decision-panel">
      <div className="panel-heading">
        <ShieldCheck size={18} />
        <span>确认与责任边界</span>
      </div>
      <StageDraftEditor process={process} onSave={onUpdateStageInput} />
      {waiting ? (
        <div className="confirm-box warning-box">
          <AlertTriangle size={18} />
          <h2>等待人工确认</h2>
          <p>{stage?.confirmation?.requiredReason}</p>
          <button className="primary-action" onClick={onConfirm} disabled={busy}>
            {busy ? "执行中" : "确认执行"}
            <CheckCircle2 size={16} />
          </button>
        </div>
      ) : process.currentStatus === "Done" ? (
        <div className="confirm-box">
          <CheckCircle2 size={18} />
          <h2>当前阶段已完成</h2>
          <p>可以继续推进到下一业务阶段，或查看 SAP 结果摘要。</p>
          <div className="button-row">
            <button className="primary-action" onClick={onAdvance} disabled={busy || process.currentStage === "PAYMENT"}>
              {process.currentStage === "PAYMENT" ? "流程已到付款建议" : "推进下一阶段"}
              <ArrowRight size={16} />
            </button>
            <Link className="secondary-action" href={`/sap-results/${process.id}`}>
              查看结果
            </Link>
          </div>
        </div>
      ) : (
        <div className="confirm-box muted-box">
          <Clock3 size={18} />
          <h2>等待 Agent 补全</h2>
          <p>当前节点仍在字段抽取、校验或运行中。缺字段时请通过对话补充。</p>
        </div>
      )}
      <BusinessResultCard process={process} />
      <TechnicalDetailToggle process={process} />
    </aside>
  );
}

function StageDraftEditor({
  process,
  onSave
}: {
  process: ProcureFlowProcess;
  onSave?: (stage: ProcureFlowStageName, fields: Record<string, unknown>) => void;
}) {
  const stage = process.stages[process.currentStage];
  const fields = getStageDraftFields(process.currentStage);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>(() => stringifyDraft(stage?.input ?? {}));

  useEffect(() => {
    setDraft(stringifyDraft(stage?.input ?? {}));
    setEditing(false);
  }, [process.currentStage, process.id, stage?.input]);

  const rows = useMemo(
    () =>
      fields.map((field) => ({
        ...field,
        value: draft[field.key] ?? stringifyValue(stage?.input?.[field.key])
      })),
    [draft, fields, stage?.input]
  );

  function saveDraft() {
    const nextFields = Object.fromEntries(
      rows.map((field) => [field.key, field.kind === "number" || field.kind === "money" ? Number(draft[field.key] ?? 0) : draft[field.key] ?? ""])
    );
    onSave?.(process.currentStage, nextFields);
    setEditing(false);
  }

  function cancelDraft() {
    setDraft(stringifyDraft(stage?.input ?? {}));
    setEditing(false);
  }

  return (
    <div className="business-draft-card">
      <div className="business-card-head">
        <div>
          <span className="small-label">业务草稿</span>
          <strong>{stageMeta[process.currentStage].label} / {stage?.selectedTool ?? "等待字段补全"}</strong>
        </div>
        {!editing ? (
          <button className="secondary-action small" onClick={() => setEditing(true)}>
            编辑草稿
            <Edit3 size={14} />
          </button>
        ) : null}
      </div>
      <div className="draft-field-list">
        {rows.map((field) => (
          <label className="draft-field-row" key={field.key}>
            <span>
              <strong>{field.label}</strong>
              <small>{field.helper}</small>
            </span>
            {editing ? (
              <input
                value={draft[field.key] ?? ""}
                type={field.kind === "number" || field.kind === "money" ? "number" : field.kind === "date" ? "date" : "text"}
                onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
              />
            ) : (
              <em>{field.value || "待补充"}{field.unit ? ` ${field.unit}` : ""}</em>
            )}
          </label>
        ))}
      </div>
      <div className="risk-note">
        <AlertTriangle size={15} />
        <span>{businessImpactByStage[process.currentStage]}</span>
      </div>
      {editing ? (
        <div className="button-row">
          <button className="primary-action" onClick={saveDraft}>
            保存修改
            <Save size={15} />
          </button>
          <button className="secondary-action" onClick={cancelDraft}>
            取消
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function BusinessResultCard({ process }: { process: ProcureFlowProcess }) {
  const stage = process.stages[process.currentStage];
  const messages = stage?.sapResult?.messages ?? [];
  const latestMessage = messages[0]?.message ?? "等待业务执行结果";
  return (
    <div className="business-result-card">
      <div className="panel-heading">
        <CheckCircle2 size={18} />
        <span>SAP 业务结果</span>
      </div>
      <div className="result-line">
        <span>单据/结果号</span>
        <strong>{stage?.sapResult?.documentNumber ?? "待生成"}</strong>
      </div>
      <div className="result-line">
        <span>业务结果</span>
        <strong>{latestMessage}</strong>
      </div>
      <p>{resultGuidanceByStage[process.currentStage]}</p>
    </div>
  );
}

export function TechnicalDetailToggle({ process }: { process: ProcureFlowProcess }) {
  const stage = process.stages[process.currentStage];
  const messages = stage?.sapResult?.messages ?? [];
  const sapSystem = process.context.sapSystem as { systemKey?: string; client?: string; useMockTools?: boolean } | undefined;
  return (
    <details className="technical-detail-card">
      <summary>技术详情</summary>
      <div className="technical-detail-grid">
        <span>Tool</span>
        <strong>{stage?.selectedTool ?? "waiting_for_tool"}</strong>
        <span>SAP 系统</span>
        <strong>{sapSystem?.systemKey ?? "s4-dev-300"} / Client {sapSystem?.client ?? "300"} / Mock {sapSystem?.useMockTools === false ? "Off" : "On"}</strong>
        <span>RETURN</span>
        <strong>{messages[0]?.message ?? "等待业务执行结果"}</strong>
      </div>
    </details>
  );
}

export function ExecutionConsole({ process }: { process: ProcureFlowProcess }) {
  return <TechnicalDetailToggle process={process} />;
}

function stringifyDraft(input: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(input).map(([key, value]) => [key, stringifyValue(value)]));
}

function stringifyValue(value: unknown) {
  if (value === undefined || value === null) return "";
  return String(value);
}

const businessImpactByStage: Record<ProcureFlowStageName, string> = {
  PR: "请确认数量、交期和工厂，避免生成错误采购申请。",
  PO: "请确认供应商、价格和付款条件，避免采购订单价格或交期偏差。",
  GR: "收货会影响库存，请确认实收数量、库位和批次信息。",
  IV: "发票校验会影响应付，请确认金额、税额和三单匹配差异。",
  PAYMENT: "这里只生成付款建议和状态跟踪，不执行真实付款。"
};

const resultGuidanceByStage: Record<ProcureFlowStageName, string> = {
  PR: "下一步可根据采购申请生成采购订单。",
  PO: "下一步等待实际到货后进行收货确认。",
  GR: "下一步可进行发票校验和三单匹配。",
  IV: "下一步可生成付款建议并跟踪状态。",
  PAYMENT: "付款建议已生成，后续由财务流程确认和跟踪。"
};
