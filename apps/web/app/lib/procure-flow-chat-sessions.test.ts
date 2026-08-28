import { describe, expect, it } from "vitest";
import {
  appendConversationMessage,
  createIsolatedProcessLoadConversation,
  createProcureFlowConversation,
  getActiveConversationStorageKey,
  getConversationStorageKey,
  getConversationForNewProcess,
  getConversationWorkGroup,
  linkConversationProcess,
  mergePersistedProcessMessages,
  parseStoredConversations,
  selectConversationForProcess,
  shouldConfirmUnsavedTransition,
  sortConversations
} from "./procure-flow-chat-sessions";
import { seedProcess } from "./procure-flow-data";

describe("ProcureFlow chat sessions", () => {
  it("creates a new AI conversation with a useful welcome message", () => {
    const session = createProcureFlowConversation("corp\\procure.user", "2026-06-20T08:00:00.000Z");

    expect(session.title).toBe("新对话");
    expect(session.messages[0]).toMatchObject({ role: "agent" });
    expect(session.processId).toBeUndefined();
    expect(session.ownerAccount).toBe("corp\\procure.user");
  });

  it("derives the conversation title from the first user request", () => {
    const session = createProcureFlowConversation("corp\\procure.user", "2026-06-20T08:00:00.000Z");
    const updated = appendConversationMessage(session, {
      role: "user",
      text: "采购 5 台笔记本电脑，下周到货，走 1000 工厂"
    });

    expect(updated.title).toContain("采购 5 台笔记本电脑");
    expect(updated.messages).toHaveLength(2);
    expect(updated.messages[1]).toMatchObject({ role: "user", createdAt: expect.any(String) });
    expect(updated.lastFocusedMessageId).toBe(updated.messages[1]?.id);
    expect(updated.updatedAt).not.toBe(session.updatedAt);
  });

  it("links conversations to ProcureFlow process ids and sorts recent first", () => {
    const oldSession = linkConversationProcess(createProcureFlowConversation("corp\\procure.user", "2026-06-20T08:00:00.000Z"), "PF-DEMO-OLD", "2026-06-20T08:05:00.000Z");
    const newSession = linkConversationProcess(createProcureFlowConversation("corp\\procure.user", "2026-06-20T09:00:00.000Z"), "PF-DEMO-NEW", "2026-06-20T09:05:00.000Z");

    expect(newSession.processId).toBe("PF-DEMO-NEW");
    expect(sortConversations([oldSession, newSession]).map((session) => session.processId)).toEqual(["PF-DEMO-NEW", "PF-DEMO-OLD"]);
  });

  it("does not allow one conversation to be rebound to another process", () => {
    const linked = linkConversationProcess(
      createProcureFlowConversation("corp\\procure.user", "2026-06-20T08:00:00.000Z"),
      "PF-DEMO-ONE"
    );

    expect(() => linkConversationProcess(linked, "PF-DEMO-TWO")).toThrow(/already linked/i);
    expect(linkConversationProcess(linked, "PF-DEMO-ONE")).toEqual(linked);
  });

  it("starts a fresh conversation before creating a second process", () => {
    const owner = "corp\\procure.user";
    const linked = linkConversationProcess(createProcureFlowConversation(owner), "PF-ONE");

    expect(getConversationForNewProcess(linked, owner).id).not.toBe(linked.id);
    const unlinked = createProcureFlowConversation(owner);
    expect(getConversationForNewProcess(unlinked, owner)).toBe(unlinked);
  });

  it("creates an isolated conversation when an exact process deep link cannot load", () => {
    const owner = "corp\\procure.user";
    const previous = appendConversationMessage(
      linkConversationProcess(createProcureFlowConversation(owner), "PF-PRIVATE"),
      { role: "user", text: "previous process private message" }
    );

    const isolated = createIsolatedProcessLoadConversation(
      owner,
      "PF-NOT-FOUND",
      "流程不存在或已不可访问。",
      "2026-08-05T10:00:00.000Z"
    );

    expect(isolated.id).not.toBe(previous.id);
    expect(isolated.processId).toBeUndefined();
    expect(isolated.ownerAccount).toBe(owner);
    expect(isolated.messages.map((message) => message.text).join(" ")).toContain("流程不存在或已不可访问");
    expect(isolated.messages.map((message) => message.text).join(" ")).not.toContain("previous process private message");
  });

  it("scopes stored conversations and active ids to the authenticated account", () => {
    const accountA = "corp\\procure.user";
    const accountB = "corp\\platform.admin";
    const conversation = createProcureFlowConversation(accountA, "2026-06-20T08:00:00.000Z");

    expect(getConversationStorageKey(accountA)).not.toBe(getConversationStorageKey(accountB));
    expect(getActiveConversationStorageKey(accountA)).not.toBe(getActiveConversationStorageKey(accountB));
    expect(parseStoredConversations(JSON.stringify([conversation]), accountA)).toHaveLength(1);
    expect(parseStoredConversations(JSON.stringify([conversation]), accountB)).toEqual([]);
  });

  it("selects the exact process conversation or creates a new linked one without rebinding", () => {
    const owner = "corp\\procure.user";
    const first = linkConversationProcess(createProcureFlowConversation(owner), "PF-ONE");
    const selected = selectConversationForProcess([first], "PF-ONE", owner);
    const created = selectConversationForProcess([first], "PF-TWO", owner);

    expect(selected.conversation.id).toBe(first.id);
    expect(created.conversation.processId).toBe("PF-TWO");
    expect(created.conversation.id).not.toBe(first.id);
    expect(created.conversations.find((item) => item.id === first.id)?.processId).toBe("PF-ONE");
  });

  it("treats persisted user messages as authoritative and preserves local AI messages by stable id", () => {
    const owner = "corp\\procure.user";
    const linked = linkConversationProcess(createProcureFlowConversation(owner), "PF-ONE");
    const withUser = appendConversationMessage(linked, {
      id: "MSG-USER-1",
      role: "user",
      text: "旧的本地文本",
      createdAt: "2026-06-20T08:01:00.000Z"
    });
    const withAgent = appendConversationMessage(withUser, {
      id: "MSG-AI-1",
      role: "agent",
      text: "本地流式 AI 回复",
      createdAt: "2026-06-20T08:02:00.000Z"
    });

    const merged = mergePersistedProcessMessages(withAgent, "PF-ONE", [
      { id: "MSG-USER-1", role: "user", text: "服务端权威文本", createdAt: "2026-06-20T08:01:00.000Z" }
    ]);

    expect(merged.messages.find((item) => item.id === "MSG-USER-1")?.text).toBe("服务端权威文本");
    expect(merged.messages.find((item) => item.id === "MSG-AI-1")?.text).toBe("本地流式 AI 回复");
    expect(() => mergePersistedProcessMessages(withAgent, "PF-TWO", [])).toThrow(/different process/i);
  });

  it("requires a decision before a dirty draft transition", () => {
    expect(shouldConfirmUnsavedTransition(true)).toBe(true);
    expect(shouldConfirmUnsavedTransition(false)).toBe(false);
  });

  it("groups a completed stage with an in-progress process under processing", () => {
    expect(
      getConversationWorkGroup({
        ...seedProcess,
        currentStatus: "Done",
        overallStatus: "InProgress"
      })
    ).toBe("处理中");
    expect(getConversationWorkGroup({ ...seedProcess, overallStatus: "Completed" })).toBe("已完成");
  });
});
