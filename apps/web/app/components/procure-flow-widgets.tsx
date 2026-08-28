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
  LoaderCircle,
  PackageCheck,
  ReceiptText,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  WalletCards
} from "lucide-react";
import type { ProcureFlowProcess, ProcureFlowStageName, ProcureFlowStatus } from "@sap-agents/shared";
import type { WorkbenchPanel, WorkbenchPrimaryAction } from "../lib/procure-flow-workbench-state";
import {
  getAiInsight,
  getBusinessErrorSummary,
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
  return <span className={`status-badge status-${status.toLowerCase()}`}>{statusLabel(status)}</span>;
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
            <span>{stageMeta[stage].label}</span>
            <small>{stageStepLabel[stage]}</small>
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
        <span>智能协同进展</span>
      </div>
      <div className="ai-insight-grid">
        <div>
          <span>已完成</span>
          {insight.completed.map((item) => (
            <p key={item}>{item}</p>
          ))}
        </div>
        <div>
          <span>需要你处理</span>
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
  const current = process.stages[process.currentStage];
  const documentCount = procureFlowStages.filter((stage) => process.stages[stage]?.sapResult?.documentNumber).length;
  const insight = getAiInsight(process);
  return (
    <div className="status-grid">
      <div className="status-card">
        <span>当前阶段</span>
        <strong>{stageMeta[process.currentStage].label}</strong>
      </div>
      <div className="status-card">
        <span>流程状态</span>
        <strong>{statusLabel(process.currentStatus)}</strong>
      </div>
      <div className="status-card">
        <span>完成度</span>
        <strong>{getProcessCompletion(process)}%</strong>
      </div>
      <div className="status-card">
        <span>待补充字段</span>
        <strong>{current?.missingFields.length ?? 0}</strong>
        <small>保存后重新检查</small>
      </div>
      <div className="status-card">
        <span>业务结果</span>
        <strong>{documentCount} 项</strong>
        <small>已生成并记录的业务单据</small>
      </div>
      <div className="status-card">
        <span>下一步</span>
        <strong>{insight.nextAction}</strong>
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

export function BusinessStagePanel({
  panel,
  process,
  draft,
  busy,
  primaryAction,
  showTechnicalDetails = false,
  onDraftChange,
  onSave,
  onPrimaryAction
}: {
  panel: WorkbenchPanel;
  process: ProcureFlowProcess;
  draft: Record<string, unknown>;
  busy?: boolean;
  primaryAction: WorkbenchPrimaryAction;
  showTechnicalDetails?: boolean;
  onDraftChange: (fields: Record<string, unknown>) => void;
  onSave: () => void;
  onPrimaryAction: () => void;
}) {
  const stage = process.stages[process.currentStage];
  const draftDirty = JSON.stringify(draft) !== JSON.stringify(stage?.input ?? {});
  const primaryDisabled = busy || panel === "running" || (panel === "draft" && draftDirty);

  return (
    <aside className="decision-panel business-stage-panel" aria-label={`${stageMeta[process.currentStage].label}业务工作区`}>
      <div className="panel-heading">
        <ShieldCheck size={18} />
        <span>{stageMeta[process.currentStage].label}业务处理</span>
      </div>

      {panel === "draft" ? (
        <ControlledStageDraftEditor
          process={process}
          draft={draft}
          dirty={draftDirty}
          busy={busy}
          onChange={onDraftChange}
          onSave={onSave}
        />
      ) : null}

      {panel === "confirm" ? (
        <div className="confirm-box warning-box">
          <AlertTriangle size={18} />
          <h2>请确认业务影响</h2>
          <p>{businessImpactByStage[process.currentStage]}</p>
          <BusinessPreview process={process} input={stage?.confirmation?.preview ?? stage?.input ?? {}} />
          <p className="confirmation-safety-note">
            草稿如有变化，需要重新检查后再确认。
          </p>
        </div>
      ) : null}

      {panel === "running" ? (
        <div className="confirm-box running-box" aria-live="polite">
          <LoaderCircle className="spin-icon" size={19} />
          <h2>正在处理</h2>
          <p>业务操作已经提交，请勿重复操作。结果返回后页面会显示业务单据与下一步。</p>
        </div>
      ) : null}

      {panel === "result" ? <BusinessResultCard process={process} /> : null}

      {panel === "error" ? (
        <div className="confirm-box error-box">
          <RotateCcw size={18} />
          <h2>当前阶段未完成</h2>
          <p>{getBusinessErrorSummary(process)}</p>
        </div>
      ) : null}

      <div className="stage-primary-action">
        <button className="primary-action" onClick={onPrimaryAction} disabled={primaryDisabled}>
          {busy ? "处理中" : primaryAction.label}
          {panel === "running" ? <LoaderCircle size={16} /> : <ArrowRight size={16} />}
        </button>
        {panel === "draft" && draftDirty ? <small>请先保存草稿，再检查业务信息。</small> : null}
        {process.currentStage === "PAYMENT" ? <small>付款阶段仅生成建议并跟踪状态，付款由财务流程继续处理。</small> : null}
      </div>

      {showTechnicalDetails ? <TechnicalDetailToggle process={process} /> : null}
    </aside>
  );
}

function ControlledStageDraftEditor({
  process,
  draft,
  dirty,
  busy,
  onChange,
  onSave
}: {
  process: ProcureFlowProcess;
  draft: Record<string, unknown>;
  dirty: boolean;
  busy?: boolean;
  onChange: (fields: Record<string, unknown>) => void;
  onSave: () => void;
}) {
  const fields = getStageDraftFields(process.currentStage);

  return (
    <div className="business-draft-card">
      <div className="business-card-head">
        <div>
          <span className="small-label">业务草稿</span>
          <strong>{stageMeta[process.currentStage].label}</strong>
        </div>
        <span className={`draft-save-state ${dirty ? "dirty" : "saved"}`}>{dirty ? "有未保存修改" : "已保存"}</span>
      </div>
      <div className="draft-field-list">
        {fields.map((field) => (
          <label className="draft-field-row" key={field.key}>
            <span>
              <strong>{field.label}</strong>
              <small>{field.helper}</small>
            </span>
            <input
              value={stringifyValue(draft[field.key])}
              type={field.kind === "number" || field.kind === "money" ? "number" : field.kind === "date" ? "date" : "text"}
              onChange={(event) =>
                onChange({
                  [field.key]:
                    field.kind === "number" || field.kind === "money"
                      ? event.target.value === "" ? "" : Number(event.target.value)
                      : event.target.value
                })
              }
            />
          </label>
        ))}
      </div>
      <div className="risk-note">
        <AlertTriangle size={15} />
        <span>{businessImpactByStage[process.currentStage]}</span>
      </div>
      <button className="secondary-action draft-save-action" onClick={onSave} disabled={!dirty || busy}>
        <Save size={15} />
        保存草稿
      </button>
    </div>
  );
}

function BusinessPreview({ process, input }: { process: ProcureFlowProcess; input: Record<string, unknown> }) {
  return (
    <div className="business-preview-list">
      {getStageDraftFields(process.currentStage).map((field) => (
        <div className="result-line" key={field.key}>
          <span>{field.label}</span>
          <strong>{stringifyValue(input[field.key]) || "未提供"}{field.unit ? ` ${field.unit}` : ""}</strong>
        </div>
      ))}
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
          <p>可以继续推进到下一业务阶段，或查看业务处理结果。</p>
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
          <h2>等待补充信息</h2>
          <p>当前阶段仍在理解需求或检查信息。缺少内容时，请在左侧对话中补充。</p>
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
          <strong>{stageMeta[process.currentStage].label}</strong>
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
  const latestMessage = stage?.sapResult?.success
    ? businessSuccessByStage[process.currentStage]
    : "等待业务执行结果";
  return (
    <div className="business-result-card" aria-live="polite">
      <div className="panel-heading">
        <CheckCircle2 size={18} />
        <span>业务处理结果</span>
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
  PAYMENT: "这里只生成付款建议并跟踪状态，付款由财务流程继续处理。"
};

const resultGuidanceByStage: Record<ProcureFlowStageName, string> = {
  PR: "下一步可根据采购申请生成采购订单。",
  PO: "下一步等待实际到货后进行收货确认。",
  GR: "下一步可进行发票校验和三单匹配。",
  IV: "下一步可生成付款建议并跟踪状态。",
  PAYMENT: "付款建议已生成，后续由财务流程确认和跟踪。"
};

const businessSuccessByStage: Record<ProcureFlowStageName, string> = {
  PR: "采购申请已创建并记录",
  PO: "采购订单已创建并记录",
  GR: "收货结果已记录，库存影响可追踪",
  IV: "发票校验已完成，差异结果已记录",
  PAYMENT: "付款建议已生成，可继续跟踪状态"
};

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    Draft: "草稿",
    NeedsInput: "待补充",
    NeedsConfirmation: "待我确认",
    InProgress: "处理中",
    Completed: "已完成",
    Collecting: "待补充",
    Checking: "校验中",
    WaitingUser: "待我确认",
    Running: "处理中",
    Done: "本阶段完成",
    Error: "需要处理"
  };
  return labels[status] ?? status;
}

const stageStepLabel: Record<ProcureFlowStageName, string> = {
  PR: "第 1 步",
  PO: "第 2 步",
  GR: "第 3 步",
  IV: "第 4 步",
  PAYMENT: "第 5 步"
};
