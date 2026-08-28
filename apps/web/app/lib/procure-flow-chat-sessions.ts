import type { AgentConversationMessage, ProcureFlowProcess } from "@sap-agents/shared";

export type ProcureFlowChatMessage = {
  id: string;
  role: "user" | "agent";
  text: string;
  createdAt: string;
};

export type ProcureFlowChatMessageInput = Pick<ProcureFlowChatMessage, "role" | "text"> &
  Partial<Pick<ProcureFlowChatMessage, "id" | "createdAt">>;

export type ProcureFlowConversation = {
  id: string;
  ownerAccount: string;
  title: string;
  subtitle: string;
  processId?: string;
  messages: ProcureFlowChatMessage[];
  lastFocusedMessageId?: string;
  createdAt: string;
  updatedAt: string;
};

const welcomeMessage =
  "你好，我是采购协同助手。你可以直接描述采购需求，我会整理业务信息、生成草稿、提示风险，并在重要操作前请你确认。";

export function createProcureFlowConversation(
  ownerAccount: string,
  now = new Date().toISOString()
): ProcureFlowConversation {
  const welcome = createMessage({ role: "agent", text: welcomeMessage }, now);
  return {
    id: `CHAT-${Date.parse(now) || Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    ownerAccount,
    title: "新对话",
    subtitle: "等待采购需求",
    messages: [welcome],
    lastFocusedMessageId: welcome.id,
    createdAt: now,
    updatedAt: now
  };
}

export function createIsolatedProcessLoadConversation(
  ownerAccount: string,
  requestedProcessId: string,
  reason: string,
  now = new Date().toISOString()
): ProcureFlowConversation {
  const conversation = createProcureFlowConversation(ownerAccount, now);
  const message = {
    ...conversation.messages[0]!,
    text: `无法打开流程 ${requestedProcessId}：${reason}`
  };
  return {
    ...conversation,
    title: "流程无法访问",
    subtitle: "未加载任何历史对话",
    messages: [message],
    lastFocusedMessageId: message.id
  };
}

export function getConversationStorageKey(domainAccount: string) {
  return `sap-agent-platform.procure-flow.conversations.${encodeURIComponent(domainAccount.toLowerCase())}`;
}

export function getActiveConversationStorageKey(domainAccount: string) {
  return `sap-agent-platform.procure-flow.active-conversation.${encodeURIComponent(domainAccount.toLowerCase())}`;
}

export function getConversationForNewProcess(
  conversation: ProcureFlowConversation | null,
  ownerAccount: string,
  now = new Date().toISOString()
) {
  if (!conversation || conversation.ownerAccount !== ownerAccount || conversation.processId) {
    return createProcureFlowConversation(ownerAccount, now);
  }
  return conversation;
}

export function parseStoredConversations(
  raw: string | null,
  domainAccount: string,
  ownedProcessIds?: ReadonlySet<string>
) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is ProcureFlowConversation => {
      if (!isConversation(item) || item.ownerAccount !== domainAccount) return false;
      return !item.processId || !ownedProcessIds || ownedProcessIds.has(item.processId);
    });
  } catch {
    return [];
  }
}

export function selectConversationForProcess(
  conversations: ProcureFlowConversation[],
  processId: string,
  ownerAccount: string,
  now = new Date().toISOString()
) {
  const existing = conversations.find(
    (conversation) => conversation.ownerAccount === ownerAccount && conversation.processId === processId
  );
  if (existing) return { conversation: existing, conversations };

  const conversation = linkConversationProcess(createProcureFlowConversation(ownerAccount, now), processId, now);
  return {
    conversation,
    conversations: sortConversations([conversation, ...conversations.filter((item) => item.ownerAccount === ownerAccount)])
  };
}

export function mergePersistedProcessMessages(
  conversation: ProcureFlowConversation,
  processId: string,
  persistedMessages: AgentConversationMessage[]
) {
  if (conversation.processId !== processId) {
    throw new Error(`Conversation ${conversation.id} belongs to a different process`);
  }

  const mergedById = new Map(
    conversation.messages
      .filter((message) => message.role === "agent")
      .map((message) => [message.id, message] as const)
  );
  for (const message of persistedMessages) mergedById.set(message.id, message);
  const messages = [...mergedById.values()].sort(
    (left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt)
  );
  const lastFocusedMessageId = messages.some((message) => message.id === conversation.lastFocusedMessageId)
    ? conversation.lastFocusedMessageId
    : messages.at(-1)?.id;

  return {
    ...conversation,
    messages,
    lastFocusedMessageId,
    subtitle: subtitleFromMessages(messages, processId),
    updatedAt: messages.at(-1)?.createdAt ?? conversation.updatedAt
  };
}

export function shouldConfirmUnsavedTransition(dirty: boolean) {
  return dirty;
}

export function appendConversationMessage(
  conversation: ProcureFlowConversation,
  message: ProcureFlowChatMessageInput,
  now = new Date().toISOString()
): ProcureFlowConversation {
  const appended = createMessage(message, message.createdAt ?? now);
  const messages = [...conversation.messages, appended];
  const firstUserMessage = messages.find((item) => item.role === "user")?.text;

  return {
    ...conversation,
    title: conversation.title === "新对话" && firstUserMessage ? titleFromMessage(firstUserMessage) : conversation.title,
    subtitle: subtitleFromMessages(messages, conversation.processId),
    messages,
    lastFocusedMessageId: appended.id,
    updatedAt: now
  };
}

export function linkConversationProcess(
  conversation: ProcureFlowConversation,
  processId: string,
  now = new Date().toISOString()
): ProcureFlowConversation {
  if (conversation.processId && conversation.processId !== processId) {
    throw new Error(`Conversation ${conversation.id} is already linked to process ${conversation.processId}`);
  }
  if (conversation.processId === processId) return conversation;
  return {
    ...conversation,
    processId,
    subtitle: `关联流程 ${processId}`,
    updatedAt: now
  };
}

export function sortConversations(conversations: ProcureFlowConversation[]) {
  return [...conversations].sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt));
}

export type ConversationWorkGroup = "需补充" | "待确认" | "处理中" | "已完成" | "异常";

export function getConversationWorkGroup(process: ProcureFlowProcess): ConversationWorkGroup {
  switch (process.overallStatus) {
    case "NeedsInput":
      return "需补充";
    case "NeedsConfirmation":
      return "待确认";
    case "Completed":
      return "已完成";
    case "Error":
      return "异常";
    default:
      return "处理中";
  }
}

function createMessage(input: ProcureFlowChatMessageInput, createdAt: string): ProcureFlowChatMessage {
  return {
    id: input.id ?? `MSG-${Date.parse(createdAt) || Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    role: input.role,
    text: input.text,
    createdAt
  };
}

function titleFromMessage(message: string) {
  const compact = message.replace(/\s+/g, " ").trim();
  return compact.length > 22 ? `${compact.slice(0, 22)}...` : compact || "新对话";
}

function subtitleFromMessages(messages: ProcureFlowChatMessage[], processId?: string) {
  if (processId) return `关联流程 ${processId}`;
  const last = [...messages].reverse().find((message) => message.role === "agent")?.text;
  if (!last) return "等待 AI 回复";
  return last.length > 28 ? `${last.slice(0, 28)}...` : last;
}

function isConversation(value: unknown): value is ProcureFlowConversation {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.ownerAccount === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.subtitle === "string" &&
    (candidate.processId === undefined || typeof candidate.processId === "string") &&
    typeof candidate.createdAt === "string" &&
    typeof candidate.updatedAt === "string" &&
    Array.isArray(candidate.messages) &&
    candidate.messages.every(isMessage)
  );
}

function isMessage(value: unknown): value is ProcureFlowChatMessage {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    (candidate.role === "user" || candidate.role === "agent") &&
    typeof candidate.text === "string" &&
    typeof candidate.createdAt === "string"
  );
}
