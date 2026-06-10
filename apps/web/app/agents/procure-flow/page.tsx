"use client";

import Link from "next/link";
import { ArrowRight, Bot, CheckCircle2, History, MessageSquareText, Plus, RefreshCw, Send, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { PlatformTopbar } from "../../components/platform-shell";
import { AiInsightPanel, ConfirmationPanel, DocumentStrip, ProcessMetrics, StageTimeline, StatusBadge } from "../../components/procure-flow-widgets";
import {
  advanceDemoProcessToNextStage,
  applyStageDraftAdjustment,
  completeCurrentStageForDemo,
  defaultMessage,
  procureFlowStages,
  seedProcess,
  stageMeta
} from "../../lib/procure-flow-data";
import { advanceProcess, confirmProcess, createProcureFlowProcess, listProcesses, loadLocalProcesses, persistProcess } from "../../lib/platform-api";
import "../../portal.css";

type ChatMessage = {
  role: "user" | "agent";
  text: string;
};

export default function ProcureFlowWorkbenchPage() {
  const [processes, setProcesses] = useState<ProcureFlowProcess[]>([seedProcess]);
  const [activeProcess, setActiveProcess] = useState<ProcureFlowProcess | null>(null);
  const [message, setMessage] = useState(defaultMessage);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { role: "agent", text: "你好，我是 ProcureFlow Agent。你可以直接描述采购需求，我会抽字段、生成草稿、提示风险，并在高影响动作前请你确认。" }
  ]);
  const [busy, setBusy] = useState(false);
  const [apiNotice, setApiNotice] = useState("使用本地 Mock 示例，启动 API 后会自动读取 /agent-processes。");
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    let mounted = true;
    listProcesses()
      .then((items) => {
        if (!mounted) return;
        const next = items.length > 0 ? items : loadLocalProcesses();
        setProcesses(next);
        setActiveProcess(null);
        setApiNotice("已连接平台 API：/agent-processes");
      })
      .catch(() => {
        if (!mounted) return;
        const local = loadLocalProcesses();
        setProcesses(local);
        setActiveProcess(local[0] ?? seedProcess);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const activeStage = activeProcess?.stages[activeProcess.currentStage];
  const recentMessages = useMemo(() => activeProcess?.auditLog.slice(-5) ?? [], [activeProcess?.auditLog]);

  async function runCreate() {
    if (!message.trim()) return;
    setBusy(true);
    setChatMessages((items) => [...items, { role: "user", text: message }]);
    try {
      const process = await createProcureFlowProcess({ message });
      setActiveProcess(process);
      setProcesses((items) => [process, ...items.filter((item) => item.id !== process.id)].slice(0, 12));
      setChatMessages((items) => [
        ...items,
        { role: "agent", text: buildAgentReply(process) }
      ]);
      setApiNotice("已通过 /agent-processes 创建流程。");
    } catch {
      const local = seedProcess;
      setActiveProcess(local);
      setChatMessages((items) => [...items, { role: "agent", text: "API 暂不可用，已切换为本地演示流程。真实开发时会继续使用同一套接口契约。" }]);
    } finally {
      setBusy(false);
    }
  }

  async function runAdvance() {
    setBusy(true);
    try {
      if (!activeProcess) return;
      if (activeProcess.id === seedProcess.id) {
        const local = persistProcess(advanceDemoProcessToNextStage(activeProcess));
        setActiveProcess(local);
        setProcesses((items) => [local, ...items.filter((item) => item.id !== local.id)].slice(0, 12));
        setChatMessages((items) => [...items, { role: "agent", text: `已推进到 ${local.currentStage}.${local.currentStatus}。` }]);
        return;
      }
      const process = await advanceProcess(activeProcess.id);
      setActiveProcess(process);
      setProcesses((items) => [process, ...items.filter((item) => item.id !== process.id)].slice(0, 12));
      setChatMessages((items) => [...items, { role: "agent", text: `已推进到 ${process.currentStage}.${process.currentStatus}。` }]);
    } catch {
      if (!activeProcess) return;
      const local = persistProcess(advanceDemoProcessToNextStage(activeProcess));
      setActiveProcess(local);
      setProcesses((items) => [local, ...items.filter((item) => item.id !== local.id)].slice(0, 12));
      setChatMessages((items) => [...items, { role: "agent", text: `API 暂不可用，已用本地 demo 推进到 ${local.currentStage}.${local.currentStatus}。` }]);
    } finally {
      setBusy(false);
    }
  }

  async function runConfirm() {
    setBusy(true);
    try {
      if (!activeProcess) return;
      if (activeProcess.id === seedProcess.id) {
        const local = persistProcess(completeCurrentStageForDemo(activeProcess));
        setActiveProcess(local);
        setProcesses((items) => [local, ...items.filter((item) => item.id !== local.id)].slice(0, 12));
        setChatMessages((items) => [...items, { role: "agent", text: `${local.currentStage} 已本地确认完成。` }]);
        return;
      }
      const process = await confirmProcess(activeProcess.id, { confirmedBy: "corp\\demo.user", comment: "ProcureFlow 工作台确认执行 mock" });
      setActiveProcess(process);
      setProcesses((items) => [process, ...items.filter((item) => item.id !== process.id)].slice(0, 12));
      setChatMessages((items) => [
        ...items,
        { role: "agent", text: `${process.currentStage} 已确认并完成。RETURN：${process.stages[process.currentStage]?.sapResult?.messages[0]?.message ?? "已记录结果"}` }
      ]);
    } catch {
      setChatMessages((items) => [...items, { role: "agent", text: "确认失败：后端 API 未连接或流程已不是待确认状态。" }]);
    } finally {
      setBusy(false);
    }
  }

  function runQuickAction(action: string) {
    setChatMessages((items) => [...items, { role: "user", text: action }, { role: "agent", text: quickActionReply(action, activeProcess) }]);
  }

  function startNewConversation() {
    setActiveProcess(null);
    setShowHistory(false);
    setMessage(defaultMessage);
    setChatMessages([
      {
        role: "agent",
        text: "请用一句话描述采购需求。我会先生成可修改草稿，再根据风险决定是否需要你确认。"
      }
    ]);
  }

  function updateStageDraft(stage: ProcureFlowProcess["currentStage"], fields: Record<string, unknown>) {
    if (!activeProcess) return;
    const next = applyStageDraftAdjustment(activeProcess, stage, fields);
    const local = persistProcess(next);
    setActiveProcess(local);
    setProcesses((items) => [local, ...items.filter((item) => item.id !== local.id)].slice(0, 12));
    setChatMessages((items) => [
      ...items,
      {
        role: "agent",
        text: `${stageMeta[stage].label}草稿已更新。我会基于新字段重新检查风险和确认预览。`
      }
    ]);
  }

  return (
    <main className="portal-shell">
      <PlatformTopbar section="ProcureFlow Agent" />
      <section className="page-heading">
        <div>
          <span className="small-label">agentKey: procure-flow</span>
          <h1>SAP ProcureFlow Agent</h1>
          <p>对话表达意图，结构化草稿确认事实，状态条展示进度，高影响动作进入人工确认。</p>
        </div>
        <div className="overview-actions">
          <span>{apiNotice}</span>
          <Link className="secondary-action" href="/processes">
            查看统一流程
          </Link>
        </div>
      </section>

      <section className="procure-flow-grid">
        <section className="conversation-panel ai-entry-panel">
          <div className="ai-entry-head">
            <div className="ai-entry-orb">
              <Bot size={20} />
            </div>
            <div>
              <span>AI 入口</span>
              <strong>ProcureFlow Assistant</strong>
              <small>用一句话发起采购需求，我会生成草稿并提示下一步。</small>
            </div>
          </div>
          <div className="ai-chat-toolbar" aria-label="对话工具">
            <button onClick={startNewConversation}>
              <Plus size={14} />
              新对话
            </button>
            <button onClick={() => setShowHistory((current) => !current)}>
              <History size={14} />
              历史
            </button>
          </div>
          <div className="ai-guide-card">
            <strong>你可以这样说</strong>
            <span>“采购 5 台笔记本电脑，下周到货，走 1000 工厂。”</span>
          </div>
          <div className="chat-log">
            {chatMessages.map((item, index) => (
              <div className={`bubble ${item.role}`} key={`${item.role}-${index}`}>
                {item.role === "agent" ? <Bot size={15} /> : null}
                <span>{item.text}</span>
              </div>
            ))}
          </div>
          <div className="quick-action-list" aria-label="AI 快捷动作">
            {["补字段", "改草稿", "解释结果"].map((action) => (
              <button className="secondary-action small" key={action} onClick={() => runQuickAction(action)}>
                {action}
              </button>
            ))}
          </div>
          <div className="composer ai-composer">
            <span>自然语言输入</span>
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} />
            <button className="composer-send" onClick={runCreate} disabled={busy || !message.trim()} aria-label="发送并创建流程" title="发送并创建流程">
              <Send size={16} />
            </button>
          </div>
          <div className={`process-mini-list embedded-list ${showHistory ? "" : "collapsed-history"}`}>
            <div className="panel-heading">
              <CheckCircle2 size={17} />
              <span>历史对话</span>
            </div>
            {processes.slice(0, 3).map((process) => (
              <button className={`mini-process-row selectable-row ${activeProcess?.id === process.id ? "selected-row" : ""}`} onClick={() => setActiveProcess(process)} key={process.id}>
                <span>{process.id}</span>
                <strong>{process.currentStage}</strong>
                <StatusBadge status={process.currentStatus} />
              </button>
            ))}
          </div>
        </section>

        {activeProcess ? (
          <section className="process-panel procure-flow-center">
            <div className="workbench-header">
              <div>
                <span className="small-label">当前流程：{activeProcess.id}</span>
                <h2>{stageMeta[activeProcess.currentStage].label}</h2>
                <p>{stageMeta[activeProcess.currentStage].description}</p>
              </div>
              <button className="icon-action" onClick={() => setProcesses(loadLocalProcesses())} aria-label="刷新本地流程">
                <RefreshCw size={17} />
              </button>
            </div>
            <StageTimeline process={activeProcess} />
            <AiInsightPanel process={activeProcess} />
            <ProcessMetrics process={activeProcess} />
            <DocumentStrip process={activeProcess} />
            <div className="flow-helper">
              <Sparkles size={18} />
              <span>PR/PO 可自动推进；GR/IV/Payment proposal 默认等待人工确认。</span>
              <button className="secondary-action" onClick={runAdvance} disabled={busy || activeProcess.currentStatus !== "Done" || activeProcess.currentStage === "PAYMENT"}>
                解析并推进
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="activity-panel">
              <div className="panel-heading">
                <MessageSquareText size={18} />
                <span>流程消息</span>
              </div>
              {(recentMessages.length > 0 ? recentMessages : ["等待流程事件"]).map((item) => (
                <div className="activity-row" key={item}>
                  {item}
                </div>
              ))}
            </div>
            <div className="return-panel">
              <div className="panel-heading">
                <CheckCircle2 size={18} />
                <span>RETURN 消息</span>
              </div>
              {(activeStage?.sapResult?.messages ?? [{ type: "I", message: "等待 SAP mock 执行结果" }]).map((item, index) => (
                <div className="return-row" key={`${item.type}-${index}`}>
                  <strong>{item.type}</strong>
                  <span>{item.id ?? "P2P"}</span>
                  <p>{item.message}</p>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <ProcureFlowEmptyCenter />
        )}

        {activeProcess ? (
          <ConfirmationPanel process={activeProcess} busy={busy} onConfirm={runConfirm} onAdvance={runAdvance} onUpdateStageInput={updateStageDraft} />
        ) : (
          <ProcureFlowEmptyRight />
        )}
      </section>
    </main>
  );
}

function ProcureFlowEmptyCenter() {
  return (
    <section className="process-panel procure-flow-center empty-workspace">
      <span className="small-label">新建采购到付款流程</span>
      <h2>AI 会在每个阶段持续协同</h2>
      <div className="empty-stage-list">
        {procureFlowStages.map((stage) => (
          <div className="empty-stage-item" key={stage}>
            <strong>{stage} / {stageMeta[stage].label}</strong>
            <span>{emptyStageHelp[stage]}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function ProcureFlowEmptyRight() {
  return (
    <aside className="decision-panel empty-workspace">
      <span className="small-label">业务草稿与确认</span>
      <h2>创建后将在这里生成草稿</h2>
      <p>AI 会把自然语言转成可检查的业务字段。你可以先修正数量、金额、税额、库位或付款建议，再确认高影响动作。</p>
      <div className="business-result-card">
        <strong>当前无单据</strong>
        <p>右侧将展示业务草稿、风险说明、确认按钮和业务化 SAP 结果。</p>
      </div>
    </aside>
  );
}

function buildAgentReply(process: ProcureFlowProcess) {
  const stage = process.stages[process.currentStage];
  const fields = Object.keys(stage?.input ?? {}).join("、") || "暂无字段";
  if (process.currentStatus === "Collecting") {
    return `我已识别需求，但还缺 ${stage?.missingFields.join("、") || "必要字段"}。你可以直接补充，也可以编辑右侧草稿。`;
  }
  return `我已生成 ${stageMeta[process.currentStage].label} 草稿，抽取字段：${fields}。当前状态 ${process.currentStatus}，下一步请查看中间的 AI 建议和右侧业务草稿。`;
}

function quickActionReply(action: string, process: ProcureFlowProcess | null) {
  if (!process) return "你可以先输入采购需求，例如：采购 5 台笔记本电脑，物料 HT-1000，工厂 1000，下周到货。";
  if (action === "补字段") return `当前阶段是 ${stageMeta[process.currentStage].label}。请直接告诉我需要补充的物料、数量、金额、库位或日期，我会更新草稿。`;
  if (action === "改草稿") return "请在右侧业务草稿卡点击“编辑草稿”，保存后我会基于新字段重新提示风险和下一步。";
  if (action === "解释结果") return process.stages[process.currentStage]?.sapResult?.messages[0]?.message ?? "当前还没有 SAP mock 返回。执行后我会把 RETURN 转成业务语言。";
  return process.currentStatus === "WaitingUser" ? "当前需要你确认或调整草稿，然后再执行高影响动作。" : "请查看中间 AI 当前参与面板，那里会告诉你下一步该推进、确认还是补字段。";
}

const emptyStageHelp: Record<ProcureFlowProcess["currentStage"], string> = {
  PR: "抽取采购需求，生成可修改的采购申请草稿。",
  PO: "继承 PR，检查供应商、价格、交期和付款条件。",
  GR: "收货前提示库存影响，允许调整实收数量和库位。",
  IV: "进行三单匹配，突出金额、税额和差异。",
  PAYMENT: "只生成付款建议和状态跟踪，不执行真实付款。"
};
