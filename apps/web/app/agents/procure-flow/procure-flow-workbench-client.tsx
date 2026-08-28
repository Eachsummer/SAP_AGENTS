"use client";

import { Bot, CheckCircle2, History, MessageSquareText, Plus, RefreshCw, Send, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { PlatformTopbar } from "../../components/platform-shell";
import { AiInsightPanel, BusinessStagePanel, DocumentStrip, ProcessMetrics, StageTimeline } from "../../components/procure-flow-widgets";
import { UnsavedChangesDialog } from "../../components/unsaved-changes-dialog";
import {
  createStageDraftDisplay,
  defaultMessage,
  getStageDraftFields,
  procureFlowStages,
  stageMeta
} from "../../lib/procure-flow-data";
import type { ProcureFlowChatMessageInput, ProcureFlowConversation } from "../../lib/procure-flow-chat-sessions";
import {
  appendConversationMessage,
  createIsolatedProcessLoadConversation,
  createProcureFlowConversation,
  getActiveConversationStorageKey,
  getConversationForNewProcess,
  getConversationStorageKey,
  linkConversationProcess,
  mergePersistedProcessMessages,
  parseStoredConversations,
  selectConversationForProcess,
  shouldConfirmUnsavedTransition,
  sortConversations
} from "../../lib/procure-flow-chat-sessions";
import {
  advanceProcess,
  appendProcessMessage,
  checkProcess,
  confirmProcess,
  createConfirmationRequest,
  createProcureFlowProcess,
  describePlatformApiError,
  getProcess,
  getProcessConversation,
  listProcesses,
  loadLocalProcesses,
  PlatformApiError,
  streamProcureFlowChat,
  updateStageInput,
  type ConfirmationRequest
} from "../../lib/platform-api";
import { deriveWorkbenchPanel, getPrimaryAction, type WorkbenchPanel } from "../../lib/procure-flow-workbench-state";
import { getStoredSession } from "../../lib/auth-client";
import "../../portal.css";

type PendingTransition =
  | { kind: "new-conversation" }
  | { kind: "history"; conversation: ProcureFlowConversation }
  | { kind: "refresh" }
  | { kind: "navigate"; href: string };

export function ProcureFlowWorkbenchClient({ initialProcessId }: { initialProcessId?: string }) {
  const router = useRouter();
  const [processes, setProcesses] = useState<ProcureFlowProcess[]>([]);
  const [activeProcess, setActiveProcess] = useState<ProcureFlowProcess | null>(null);
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [panelOverride, setPanelOverride] = useState<WorkbenchPanel | null>(null);
  const [message, setMessage] = useState(defaultMessage);
  const [conversations, setConversations] = useState<ProcureFlowConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState("");
  const [busy, setBusy] = useState(false);
  const [apiNotice, setApiNotice] = useState("正在同步流程…");
  const [showHistory, setShowHistory] = useState(false);
  const [domainAccount, setDomainAccount] = useState("");
  const [admin, setAdmin] = useState(false);
  const [pendingTransition, setPendingTransition] = useState<PendingTransition | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const confirmationRequestRef = useRef<ConfirmationRequest | null>(null);

  useEffect(() => {
    const session = getStoredSession();
    const account = session?.user.domainAccount;
    if (!account) {
      setApiNotice("登录已失效，请重新登录。");
      return;
    }
    setDomainAccount(account);
    setAdmin(session.user.role === "admin");

    let mounted = true;
    const load = initialProcessId
      ? Promise.all([getProcess(initialProcessId), getProcessConversation(initialProcessId)]).then(
          ([process, persistedMessages]) => {
            const stored = loadStoredConversations(account);
            const selected = selectConversationForProcess(stored, process.id, account);
            const conversation = mergePersistedProcessMessages(selected.conversation, process.id, persistedMessages);
            return {
              items: [process],
              active: process,
              conversations: sortConversations([
                conversation,
                ...selected.conversations.filter((item) => item.id !== conversation.id)
              ]),
              activeConversationId: conversation.id
            };
          }
        )
      : listProcesses().then((items) => {
          const ownedIds = new Set(items.map((process) => process.id));
          const stored = loadStoredConversations(account, ownedIds);
          const conversations = stored.length > 0 ? stored : [createProcureFlowConversation(account)];
          const storedActiveId = loadStoredActiveConversationId(account);
          return {
            items,
            active: null,
            conversations,
            activeConversationId: conversations.some((item) => item.id === storedActiveId)
              ? storedActiveId
              : conversations[0]?.id ?? ""
          };
        });
    load
      .then(({ items, active, conversations: loadedConversations, activeConversationId: loadedActiveId }) => {
        if (!mounted) return;
        setProcesses(items);
        setActiveProcess(active);
        setConversations(loadedConversations);
        setActiveConversationId(loadedActiveId);
        persistStoredConversations(loadedConversations, account);
        setApiNotice("业务流程与对话已同步。");
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        const canUseOwnedSnapshot = !initialProcessId && error instanceof PlatformApiError && error.network;
        const stored = initialProcessId ? [] : loadStoredConversations(account);
        const fallbackConversations = initialProcessId
          ? [
              createIsolatedProcessLoadConversation(
                account,
                initialProcessId,
                describePlatformApiError(error, "加载流程").replace(/^加载流程失败：?\s*/, "")
              )
            ]
          : stored.length > 0
            ? stored
            : [createProcureFlowConversation(account)];
        setProcesses(canUseOwnedSnapshot ? loadLocalProcesses() : []);
        setActiveProcess(null);
        setConversations(fallbackConversations);
        setActiveConversationId(fallbackConversations[0]?.id ?? "");
        setApiNotice(describePlatformApiError(error, initialProcessId ? "加载流程" : "加载流程列表"));
      });
    return () => {
      mounted = false;
    };
  }, [initialProcessId]);

  useEffect(() => {
    if (!activeConversationId || !domainAccount || typeof window === "undefined") return;
    window.localStorage.setItem(getActiveConversationStorageKey(domainAccount), activeConversationId);
  }, [activeConversationId, domainAccount]);

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeConversationId) ?? conversations[0] ?? null,
    [activeConversationId, conversations]
  );
  const chatMessages = activeConversation?.messages ?? [];
  const activeStage = activeProcess?.stages[activeProcess.currentStage];
  const draftDirty = JSON.stringify(draft) !== JSON.stringify(activeStage?.input ?? {});
  const derivedPanel = deriveWorkbenchPanel(activeProcess);
  const panel = panelOverride ?? derivedPanel;
  const primaryAction =
    panelOverride === "draft" && activeProcess?.currentStatus === "Error"
      ? { command: "check" as const, label: "重新检查" }
      : getPrimaryAction(activeProcess);
  const recentMessages = useMemo(
    () => activeProcess?.auditLog.slice(-5).map(formatAuditMessage) ?? [],
    [activeProcess?.auditLog]
  );
  const sortedConversations = useMemo(() => sortConversations(conversations), [conversations]);

  useEffect(() => {
    confirmationRequestRef.current = null;
  }, [activeProcess?.id, activeProcess?.currentStage, activeStage?.confirmation?.previewVersion]);

  useEffect(() => {
    setDraft(activeStage?.input ?? {});
    setPanelOverride(null);
  }, [activeProcess?.id, activeProcess?.currentStage, activeStage?.inputVersion]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: "end" });
  }, [chatMessages.length, chatMessages.at(-1)?.text, activeConversationId]);

  useEffect(() => {
    if (!draftDirty) return;
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [draftDirty]);

  async function runCreate() {
    const userMessage = message.trim();
    if (!userMessage || !domainAccount) return;
    setBusy(true);
    const baseConversation = activeProcess
      ? activeConversation ?? createProcureFlowConversation(domainAccount)
      : getConversationForNewProcess(activeConversation, domainAccount);
    const withUserMessage = appendConversationMessage(baseConversation, { role: "user", text: userMessage });
    saveConversation(withUserMessage);
    setActiveConversationId(withUserMessage.id);
    setMessage("");

    try {
      if (activeProcess) {
        const linkedConversation = linkConversationProcess(withUserMessage, activeProcess.id);
        const persistedMessages = await appendProcessMessage(activeProcess.id, asUserProcessMessage(linkedConversation));
        const synchronized = mergePersistedProcessMessages(linkedConversation, activeProcess.id, persistedMessages);
        saveConversation(synchronized);
        await streamAgentReply(synchronized, activeProcess, userMessage);
        setApiNotice("消息已发送，当前流程等待你的下一步操作。");
        return;
      }

      const initialStage = inferProcureFlowInitialStage(userMessage);
      if (!initialStage) {
        await streamAgentReply(withUserMessage, null, userMessage);
        setApiNotice("我已回复你的问题；这次没有创建新的采购流程。");
        return;
      }

      const process = await createProcureFlowProcess({ message: userMessage, initialStage });
      let linkedConversation = linkConversationProcess(withUserMessage, process.id);
      try {
        const persistedMessages = await appendProcessMessage(process.id, asUserProcessMessage(linkedConversation));
        linkedConversation = mergePersistedProcessMessages(linkedConversation, process.id, persistedMessages);
      } catch (error) {
        saveConversation(
          appendConversationMessage(linkedConversation, {
            role: "agent",
            text: `${describePlatformApiError(error, "同步对话")} 流程草稿已经创建，可稍后重新发送消息。`
          })
        );
        setApiNotice("流程草稿已创建，但对话同步失败；未执行任何业务动作。");
        router.replace(`/agents/procure-flow/processes/${process.id}`);
        return;
      }
      linkedConversation = appendConversationMessage(linkedConversation, {
        role: "agent",
        text: buildAgentReply(process)
      });
      saveConversation(linkedConversation);
      setApiNotice("业务草稿已创建，请核对右侧信息。");
      router.replace(`/agents/procure-flow/processes/${process.id}`);
    } catch (error) {
      const errorMessage = describePlatformApiError(error, "创建流程");
      saveConversation(
        appendConversationMessage(withUserMessage, {
          role: "agent",
          text: `${errorMessage} 当前流程状态未改变，你可以修正输入或稍后重试。`
        })
      );
      setApiNotice(errorMessage);
      setMessage(userMessage);
    } finally {
      setBusy(false);
    }
  }

  async function runAdvance() {
    setBusy(true);
    try {
      if (!activeProcess) return;
      const process = await advanceProcess(activeProcess.id);
      acceptServerProcess(process);
      appendToActiveConversation({
        role: "agent",
        text: `已进入${stageMeta[process.currentStage].label}阶段，请查看右侧草稿和下一步。`
      });
    } catch (error) {
      appendToActiveConversation({
        role: "agent",
        text: `${describePlatformApiError(error, "推进流程")} 当前阶段保持不变，请根据提示处理后重试。`
      });
    } finally {
      setBusy(false);
    }
  }

  async function runConfirm() {
    setBusy(true);
    try {
      if (!activeProcess) return;
      const request =
        confirmationRequestRef.current ??
        createConfirmationRequest(activeProcess, { comment: "用户已在 ProcureFlow 工作台审阅并确认当前预览" });
      confirmationRequestRef.current = request;
      const process = await confirmProcess(activeProcess.id, request);
      acceptServerProcess(process);
      appendToActiveConversation({
        role: "agent",
        text: `${stageMeta[process.currentStage].label}已确认完成。${businessResultSummary(process)}`
      });
    } catch (error) {
      appendToActiveConversation({
        role: "agent",
        text: `${describePlatformApiError(error, "确认执行")} 当前阶段保持不变。`
      });
    } finally {
      setBusy(false);
    }
  }

  async function runCheck() {
    if (!activeProcess) return;
    setBusy(true);
    try {
      const process = await checkProcess(activeProcess.id);
      acceptServerProcess(process);
      appendToActiveConversation({
        role: "agent",
        text:
          process.currentStatus === "WaitingUser"
            ? `${stageMeta[process.currentStage].label}已完成检查，请审阅业务影响后确认。`
            : process.currentStatus === "Done"
              ? `${stageMeta[process.currentStage].label}已完成，并生成业务结果。`
              : `${stageMeta[process.currentStage].label}已完成检查，请按页面提示继续。`
      });
      setApiNotice("业务信息已检查，请按页面提示继续。");
    } catch (error) {
      setApiNotice(describePlatformApiError(error, "检查业务信息"));
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft(fields: Record<string, unknown>) {
    if (!activeProcess || !activeStage) return false;
    setBusy(true);
    try {
      const process = await updateStageInput(
        activeProcess.id,
        activeProcess.currentStage,
        fields,
        activeStage.inputVersion
      );
      acceptServerProcess(process);
      appendToActiveConversation({
        role: "agent",
        text: `${stageMeta[process.currentStage].label}草稿已保存。接下来会重新检查字段和业务风险。`
      });
      setApiNotice("草稿已保存，请重新检查后再确认。");
      return true;
    } catch (error) {
      setApiNotice(describePlatformApiError(error, "保存草稿"));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function runPrimaryAction() {
    if (!activeProcess || busy) return;
    switch (primaryAction.command) {
      case "complete-draft":
      case "check":
        await runCheck();
        return;
      case "confirm":
        await runConfirm();
        return;
      case "advance":
        await runAdvance();
        return;
      case "edit":
        setDraft(activeStage?.input ?? {});
        setPanelOverride("draft");
        setApiNotice("请修正当前草稿后保存，再重新检查。");
        return;
      case "view-payment-status":
      case "view-result":
        setApiNotice("当前业务结果已显示。付款阶段只提供建议与状态跟踪。");
        return;
      case "wait":
      case "start":
        return;
    }
  }

  async function runQuickAction(action: string) {
    if (!domainAccount) return;
    const baseConversation = activeConversation ?? createProcureFlowConversation(domainAccount);
    const withUser = appendConversationMessage(baseConversation, { role: "user", text: action });
    let synchronized = withUser;
    if (activeProcess) {
      try {
        const linked = linkConversationProcess(withUser, activeProcess.id);
        const persisted = await appendProcessMessage(activeProcess.id, asUserProcessMessage(linked));
        synchronized = mergePersistedProcessMessages(linked, activeProcess.id, persisted);
      } catch (error) {
        setApiNotice(describePlatformApiError(error, "发送消息"));
        return;
      }
    }
    saveConversation(
      appendConversationMessage(synchronized, { role: "agent", text: quickActionReply(action, activeProcess) })
    );
    setActiveConversationId(withUser.id);
  }

  function startNewConversation() {
    if (!domainAccount) return;
    requestTransition({ kind: "new-conversation" });
  }

  function performNewConversation() {
    if (!domainAccount) return;
    const nextConversation = createProcureFlowConversation(domainAccount);
    saveConversation(nextConversation);
    setActiveConversationId(nextConversation.id);
    setActiveProcess(null);
    setShowHistory(false);
    setMessage(defaultMessage);
    router.push("/agents/procure-flow");
  }

  function updateDraft(fields: Record<string, unknown>) {
    if (!activeProcess) return;
    setDraft(createStageDraftDisplay(activeProcess, activeProcess.currentStage, fields));
  }

  function selectConversation(conversation: ProcureFlowConversation) {
    requestTransition({ kind: "history", conversation });
  }

  function performConversationSelection(conversation: ProcureFlowConversation) {
    setActiveConversationId(conversation.id);
    setShowHistory(false);
    if (!conversation.processId) {
      setActiveProcess(null);
      router.push("/agents/procure-flow");
      return;
    }
    router.push(`/agents/procure-flow/processes/${conversation.processId}`);
  }

  function requestTransition(transition: PendingTransition) {
    if (shouldConfirmUnsavedTransition(draftDirty)) {
      setPendingTransition(transition);
      return;
    }
    void executeTransition(transition);
  }

  async function executeTransition(transition: PendingTransition) {
    setPendingTransition(null);
    if (transition.kind === "new-conversation") {
      performNewConversation();
      return;
    }
    if (transition.kind === "history") {
      performConversationSelection(transition.conversation);
      return;
    }
    if (transition.kind === "refresh") {
      await refreshActiveProcess();
      return;
    }
    router.push(transition.href);
  }

  async function saveBeforeTransition() {
    if (!pendingTransition) return;
    const transition = pendingTransition;
    const saved = await saveDraft(draft);
    if (saved) await executeTransition(transition);
  }

  function discardBeforeTransition() {
    if (!pendingTransition) return;
    const transition = pendingTransition;
    setDraft(activeStage?.input ?? {});
    void executeTransition(transition);
  }

  function acceptServerProcess(process: ProcureFlowProcess) {
    setActiveProcess(process);
    setDraft(process.stages[process.currentStage]?.input ?? {});
    setPanelOverride(null);
    setProcesses((items) => [process, ...items.filter((item) => item.id !== process.id)].slice(0, 12));
  }

  async function refreshActiveProcess() {
    if (!activeProcess) return;
    setBusy(true);
    try {
      acceptServerProcess(await getProcess(activeProcess.id));
      setApiNotice("当前流程已刷新。");
    } catch (error) {
      setApiNotice(describePlatformApiError(error, "刷新流程"));
    } finally {
      setBusy(false);
    }
  }

  function appendToActiveConversation(message: ProcureFlowChatMessageInput) {
    if (!domainAccount) return;
    const baseConversation = activeConversation ?? createProcureFlowConversation(domainAccount);
    const nextConversation = appendConversationMessage(baseConversation, message);
    saveConversation(nextConversation);
    setActiveConversationId(nextConversation.id);
  }

  async function streamAgentReply(conversation: ProcureFlowConversation, process: ProcureFlowProcess | null, userMessage: string) {
    const seeded = appendConversationMessage(conversation, { role: "agent", text: "" });
    setConversations((current) => sortConversations([seeded, ...current.filter((item) => item.id !== seeded.id)]).slice(0, 20));
    setActiveConversationId(seeded.id);
    let streamedText = "";
    try {
      await streamProcureFlowChat(
        {
          message: userMessage,
          context: process
            ? {
                processId: process.id,
                currentStage: process.currentStage,
                currentStatus: process.currentStatus,
                stageInput: process.stages[process.currentStage]?.input,
                missingFields: process.stages[process.currentStage]?.missingFields
              }
            : {
                mode: "general_chat",
                note: "这条消息未识别为采购到付款执行请求，不创建 ProcureFlow 流程。"
              }
        },
        (chunk) => {
          streamedText += chunk;
          replaceLastAgentMessage(seeded, streamedText);
        }
      );
      if (!streamedText.trim()) replaceLastAgentMessage(seeded, process ? buildAgentReply(process) : "我已收到，请继续描述你的问题。");
    } catch {
      replaceLastAgentMessage(seeded, process ? buildAgentReply(process) : "智能助手暂时无法回复，请稍后再试。");
    }
  }

  function replaceLastAgentMessage(seedConversation: ProcureFlowConversation, text: string) {
    setConversations((current) => {
      const hasConversation = current.some((conversation) => conversation.id === seedConversation.id);
      const source = hasConversation ? current : [seedConversation, ...current];
      const next = sortConversations(
        source.map((conversation) => {
          if (conversation.id !== seedConversation.id) return conversation;
          const messages = [...conversation.messages];
          for (let index = messages.length - 1; index >= 0; index -= 1) {
            if (messages[index]?.role === "agent") {
              messages[index] = { ...messages[index]!, text };
              break;
            }
          }
          return {
            ...conversation,
            subtitle: text.slice(0, 40) || conversation.subtitle,
            updatedAt: new Date().toISOString(),
            messages
          };
        })
      ).slice(0, 20);
      persistStoredConversations(next, domainAccount);
      return next;
    });
  }

  function saveConversation(conversation: ProcureFlowConversation) {
    setConversations((current) => {
      const next = sortConversations([conversation, ...current.filter((item) => item.id !== conversation.id)]).slice(0, 20);
      persistStoredConversations(next, domainAccount);
      return next;
    });
  }

  return (
    <main className="portal-shell">
      <PlatformTopbar
        section="采购助手"
        onNavigate={(href) => {
          if (!draftDirty) return true;
          requestTransition({ kind: "navigate", href });
          return false;
        }}
      />
      <section className="page-heading">
        <div>
          <span className="small-label">采购到付款协同</span>
          <h1>采购到付款助手</h1>
          <p>说出采购需求，核对生成的业务草稿，并在重要操作前完成确认。</p>
        </div>
        <div className="overview-actions">
          <span aria-live="polite">{apiNotice}</span>
          <button className="secondary-action" onClick={() => requestTransition({ kind: "navigate", href: "/processes" })}>
            查看我的流程
          </button>
        </div>
      </section>

      <section className="procure-flow-grid">
        <section className="conversation-panel ai-entry-panel">
          <div className="ai-entry-head">
            <div className="ai-entry-orb">
              <Bot size={20} />
            </div>
            <div>
              <span>智能助手</span>
              <strong>采购协同助手</strong>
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
            <strong>{activeConversation?.title ?? "你可以这样说"}</strong>
            <span>{activeConversation?.processId ? "已关联历史流程，可从“历史”继续处理" : "“采购 5 台笔记本电脑，下周到货，送到 1000 工厂。”"}</span>
          </div>
          <div className="chat-log">
            {chatMessages.map((item) => (
              <div className={`bubble ${item.role}`} key={item.id}>
                {item.role === "agent" ? <Bot size={15} /> : null}
                {renderChatMessage(item.text)}
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          <div className="quick-action-list" aria-label="AI 快捷动作">
            {["补字段", "改草稿", "解释结果"].map((action) => (
              <button className="secondary-action small" key={action} onClick={() => void runQuickAction(action)}>
                {action}
              </button>
            ))}
          </div>
          <div className="composer ai-composer">
            <span>自然语言输入</span>
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} />
            <button
              className="composer-send"
              onClick={runCreate}
              disabled={busy || !message.trim()}
              aria-label={activeProcess ? "发送消息" : "发送并创建流程"}
              title={activeProcess ? "发送消息" : "发送并创建流程"}
            >
              <Send size={16} />
            </button>
          </div>
          <div className={`process-mini-list embedded-list ${showHistory ? "" : "collapsed-history"}`}>
            <div className="panel-heading">
              <CheckCircle2 size={17} />
              <span>历史对话</span>
            </div>
            {sortedConversations.map((conversation) => (
              <button
                className={`mini-process-row chat-session-row selectable-row ${activeConversation?.id === conversation.id ? "selected-row" : ""}`}
                onClick={() => selectConversation(conversation)}
                key={conversation.id}
              >
                <span>{conversation.title}</span>
                <strong>{conversation.processId ? "流程" : "对话"}</strong>
                <small>{conversation.processId ? conversation.subtitle || "已关联采购流程" : conversation.subtitle}</small>
              </button>
            ))}
          </div>
        </section>

        {activeProcess ? (
          <section className="process-panel procure-flow-center">
            <div className="workbench-header">
              <div>
                <span className="small-label">当前采购流程</span>
                <h2>{stageMeta[activeProcess.currentStage].label}</h2>
                <p>{stageMeta[activeProcess.currentStage].description}</p>
              </div>
              <button className="icon-action" onClick={() => requestTransition({ kind: "refresh" })} disabled={busy} aria-label="刷新流程">
                <RefreshCw size={17} />
              </button>
            </div>
            <StageTimeline process={activeProcess} />
            <AiInsightPanel process={activeProcess} />
            <ProcessMetrics process={activeProcess} />
            <DocumentStrip process={activeProcess} />
            <div className="flow-helper">
              <Sparkles size={18} />
              <span>下一步：{primaryAction.label}。收货、发票校验和付款建议需要人工确认。</span>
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
          </section>
        ) : (
          <ProcureFlowEmptyCenter />
        )}

        {activeProcess ? (
          <BusinessStagePanel
            panel={panel}
            process={activeProcess}
            draft={draft}
            busy={busy}
            primaryAction={primaryAction}
            showTechnicalDetails={admin}
            onDraftChange={updateDraft}
            onSave={() => saveDraft(draft)}
            onPrimaryAction={runPrimaryAction}
          />
        ) : (
          <ProcureFlowEmptyRight />
        )}
      </section>
      <UnsavedChangesDialog
        open={pendingTransition !== null}
        busy={busy}
        onSave={saveBeforeTransition}
        onDiscard={discardBeforeTransition}
        onCancel={() => setPendingTransition(null)}
      />
    </main>
  );
}

function ProcureFlowEmptyCenter() {
  return (
    <section className="process-panel procure-flow-center empty-workspace">
      <span className="small-label">新建采购到付款流程</span>
      <h2>智能助手会在每个阶段持续协同</h2>
      <div className="empty-stage-list">
        {procureFlowStages.map((stage) => (
          <div className="empty-stage-item" key={stage}>
            <strong>{stageMeta[stage].label}</strong>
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
      <p>智能助手会把自然语言转成可检查的业务字段。你可以先修正数量、金额、税额、库位或付款建议，再确认重要操作。</p>
      <div className="business-result-card">
        <strong>当前无单据</strong>
        <p>右侧将展示业务草稿、风险说明、确认按钮和处理结果。</p>
      </div>
    </aside>
  );
}

function buildAgentReply(process: ProcureFlowProcess) {
  const stage = process.stages[process.currentStage];
  const fieldLabels = new Map(getStageDraftFields(process.currentStage).map((field) => [field.key, field.label]));
  const fields = Object.keys(stage?.input ?? {}).map((field) => fieldLabels.get(field) ?? "其他业务信息").join("、") || "暂无信息";
  if (process.currentStatus === "Collecting" && stage?.missingFields.length) {
    const missing = stage.missingFields.map((field) => fieldLabels.get(field) ?? "必要业务信息").join("、");
    return `我已理解需求，还需要补充：${missing}。你可以直接告诉我，也可以编辑右侧草稿。`;
  }
  return `我已生成${stageMeta[process.currentStage].label}草稿，整理了：${fields}。请先核对右侧信息，再完成业务检查。`;
}

function quickActionReply(action: string, process: ProcureFlowProcess | null) {
  if (!process) return "你可以先输入采购需求，例如：采购 5 台笔记本电脑，物料 HT-1000，工厂 1000，下周到货。";
  if (action === "补字段") return `当前阶段是 ${stageMeta[process.currentStage].label}。请直接告诉我需要补充的物料、数量、金额、库位或日期，我会更新草稿。`;
  if (action === "改草稿") return "请直接在右侧修改业务草稿并保存，我会根据新信息重新提示风险和下一步。";
  if (action === "解释结果") return process.stages[process.currentStage]?.sapResult ? businessResultSummary(process) : "当前还没有处理结果。完成后我会把系统消息解释成业务语言。";
  return process.currentStatus === "WaitingUser" ? "当前需要你确认或调整草稿，然后再继续重要操作。" : "请查看中间的智能协同进展，那里会告诉你下一步该推进、确认还是补充信息。";
}

function businessResultSummary(process: ProcureFlowProcess) {
  const documentNumber = process.stages[process.currentStage]?.sapResult?.documentNumber;
  const label = stageMeta[process.currentStage].label;
  if (process.currentStage === "PAYMENT") {
    return `付款建议${documentNumber ? ` ${documentNumber}` : ""}已生成，可继续跟踪状态；系统不会直接执行付款。`;
  }
  return `${label}${documentNumber ? ` ${documentNumber}` : ""}已记录，下一步建议已显示在业务结果卡。`;
}

function formatAuditMessage(message: string) {
  const advancedStage = message.match(/advanced to (PR|PO|GR|IV|PAYMENT)/)?.[1];
  const stage = procureFlowStages.find((candidate) => message.includes(`${candidate}.`) || candidate === advancedStage);
  const label = stage ? stageMeta[stage].label : "流程";
  if (message.includes("process created")) return "流程已创建，业务草稿等待核对。";
  if (message.includes(".Running")) return `${label}正在处理中。`;
  if (message.includes(".Done")) return `${label}已完成并记录结果。`;
  if (message.includes(".WaitingUser")) return `${label}等待人工确认。`;
  if (message.includes(".Collecting")) return `${label}草稿已更新，等待检查。`;
  if (message.includes("advanced to")) return `流程已进入${label}阶段。`;
  return "流程状态已更新。";
}

function inferProcureFlowInitialStage(message: string): ProcureFlowProcess["currentStage"] | null {
  const text = message.toLowerCase();
  const hasAny = (keywords: string[]) => keywords.some((keyword) => text.includes(keyword.toLowerCase()));

  if (hasAny(["付款", "payment", "付款建议", "付款状态", "支付建议"])) return "PAYMENT";
  if (hasAny(["发票", "invoice", "发票校验", "三单匹配", "iv"])) return "IV";
  if (hasAny(["收货", "goods receipt", "入库", "gr", "实收"])) return "GR";
  if (hasAny(["采购订单", "purchase order", "po", "供应商"])) return "PO";
  if (hasAny(["采购申请", "purchase requisition", "pr", "采购", "物料", "供应商", "工厂"])) return "PR";

  return null;
}

const emptyStageHelp: Record<ProcureFlowProcess["currentStage"], string> = {
  PR: "理解采购需求，生成可修改的采购申请草稿。",
  PO: "根据采购申请检查供应商、价格、交期和付款条件。",
  GR: "收货前提示库存影响，允许调整实收数量和库位。",
  IV: "核对采购订单、收货和发票，突出金额、税额和差异。",
  PAYMENT: "只生成付款建议并跟踪状态，付款由财务流程继续处理。"
};

function loadStoredConversations(domainAccount: string, ownedProcessIds?: ReadonlySet<string>) {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(getConversationStorageKey(domainAccount));
  return sortConversations(parseStoredConversations(raw, domainAccount, ownedProcessIds));
}

function persistStoredConversations(conversations: ProcureFlowConversation[], domainAccount: string) {
  if (typeof window === "undefined" || !domainAccount) return;
  const owned = conversations
    .filter((conversation) => conversation.ownerAccount === domainAccount)
    .map(normalizeStoredConversation);
  window.localStorage.setItem(getConversationStorageKey(domainAccount), JSON.stringify(owned));
}

function loadStoredActiveConversationId(domainAccount: string) {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(getActiveConversationStorageKey(domainAccount)) ?? "";
}

function renderChatMessage(text: string) {
  if (!text.trim()) return <span className="message-loading">AI 正在思考...</span>;

  const blocks: ReactNode[] = [];
  let listItems: ReactNode[] = [];
  let orderedItems: ReactNode[] = [];

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push(<ul key={`ul-${blocks.length}`}>{listItems}</ul>);
      listItems = [];
    }
    if (orderedItems.length > 0) {
      blocks.push(<ol key={`ol-${blocks.length}`}>{orderedItems}</ol>);
      orderedItems = [];
    }
  };

  text.split(/\n+/).forEach((rawLine, lineIndex) => {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      return;
    }

    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (bullet) {
      if (orderedItems.length > 0) flushList();
      listItems.push(<li key={`li-${lineIndex}`}>{renderInlineMarkdown(bullet[1])}</li>);
      return;
    }

    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    if (ordered) {
      if (listItems.length > 0) flushList();
      orderedItems.push(<li key={`oli-${lineIndex}`}>{renderInlineMarkdown(ordered[1])}</li>);
      return;
    }

    flushList();
    const heading = line.replace(/^#{1,6}\s+/, "");
    blocks.push(<p key={`p-${lineIndex}`}>{renderInlineMarkdown(heading)}</p>);
  });

  flushList();
  return <div className="message-markdown">{blocks}</div>;
}

function renderInlineMarkdown(text: string) {
  return text
    .split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part, index) => {
      if (part.startsWith("`") && part.endsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
      if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
      return <span key={index}>{part}</span>;
    });
}

function normalizeStoredConversation(conversation: ProcureFlowConversation): ProcureFlowConversation {
  const messages = conversation.messages
    .filter((message) => message.role !== "agent" || message.text.trim().length > 0)
    .map((message, index) => ({
      ...message,
      id: message.id || `MSG-MIGRATED-${conversation.id}-${index}`,
      createdAt: message.createdAt || conversation.updatedAt || conversation.createdAt
    }));
  return {
    ...conversation,
    messages: messages.length > 0 ? messages : createProcureFlowConversation(conversation.ownerAccount, conversation.createdAt).messages,
    lastFocusedMessageId: conversation.lastFocusedMessageId ?? messages.at(-1)?.id
  };
}

function asUserProcessMessage(conversation: ProcureFlowConversation) {
  const message = [...conversation.messages].reverse().find((item) => item.role === "user");
  if (!message) throw new Error(`Conversation ${conversation.id} has no user message to persist`);
  return {
    id: message.id,
    role: "user" as const,
    text: message.text,
    createdAt: message.createdAt
  };
}
