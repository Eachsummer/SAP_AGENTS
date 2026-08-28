import "reflect-metadata";
import { BadRequestException, ConflictException, ForbiddenException, UnauthorizedException } from "@nestjs/common";
import type {
  AgentConversationMessage,
  ProcureFlowProcess,
  SapActionResult,
  SapBusinessTool,
  ToolContext
} from "@sap-agents/shared";
import { describe, expect, it, vi } from "vitest";
import { AgentProcessesController } from "../agent-processes.controller.js";
import { AgentProcessesService } from "../agent-processes.service.js";
import { InMemoryAgentProcessStore } from "../in-memory-agent-process.store.js";
import { ProcureFlowAgentService } from "../../../procure-flow/procure-flow.agent.js";
import { ProcureFlowService } from "../../../procure-flow/procure-flow.service.js";
import { PlatformConfigService } from "../../config/platform-config.service.js";
import { advanceProcureFlowProcess } from "../../../procure-flow/procure-flow.state-machine.js";

function createService() {
  return new AgentProcessesService(new ProcureFlowService(new ProcureFlowAgentService(), new InMemoryAgentProcessStore()));
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((next) => {
    resolve = next;
  });
  return { promise, resolve };
}

const mockUserRole = "user";
const mockUserAccount = "corp\\procure.user";

describe("Agent processes API route", () => {
  it("uses agent-processes as the platform process API slug", () => {
    expect(Reflect.getMetadata("path", AgentProcessesController)).toBe("agent-processes");
  });

  it("requires a recognized mock-auth header pair on unified process routes", async () => {
    const controller = new AgentProcessesController(createService());

    await expect(Promise.resolve().then(() => Reflect.apply(controller.list, controller, [])))
      .rejects.toBeInstanceOf(UnauthorizedException);
    await expect(Promise.resolve().then(() => Reflect.apply(
      controller.list,
      controller,
      ["user", "corp\\unknown.user"]
    )))
      .rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("derives process ownership from authenticated headers instead of requester body", async () => {
    const service = createService();
    const controller = new AgentProcessesController(service);

    await expect(Reflect.apply(controller.create, controller, [{
      agentKey: "procure-flow",
      message: "创建采购申请",
      requester: { domainAccount: "corp\\platform.admin" }
    }, "user", "corp\\procure.user"])).rejects.toBeInstanceOf(ForbiddenException);

    const created = await Reflect.apply(controller.create, controller, [{
      agentKey: "procure-flow",
      message: "创建采购申请",
      requester: { domainAccount: "corp\\procure.user" }
    }, "user", "corp\\procure.user"]);
    expect(created.requester.domainAccount).toBe("corp\\procure.user");
  });

  it("limits normal users to their processes while allowing admin read governance", async () => {
    const service = createService();
    const controller = new AgentProcessesController(service);
    const adminOwned = await service.create({
      agentKey: "procure-flow",
      message: "管理员流程",
      requester: { domainAccount: "corp\\platform.admin" }
    });
    const userOwned = await service.create({
      agentKey: "procure-flow",
      message: "用户流程",
      requester: { domainAccount: "corp\\procure.user" }
    });

    const normalList = await Reflect.apply(controller.list, controller, ["user", "corp\\procure.user"]);
    expect(normalList.map((process: ProcureFlowProcess) => process.id)).toEqual([userOwned.id]);
    await expect(Reflect.apply(controller.get, controller, [adminOwned.id, "user", "corp\\procure.user"]))
      .rejects.toBeInstanceOf(ForbiddenException);
    await expect(Reflect.apply(controller.get, controller, [userOwned.id, "admin", "corp\\platform.admin"]))
      .resolves.toMatchObject({ id: userOwned.id });
  });

  it("does not trust mutation actors supplied in request bodies", async () => {
    const service = createService();
    const controller = new AgentProcessesController(service);
    const created = await service.create({
      agentKey: "procure-flow",
      message: "创建采购申请",
      requester: { domainAccount: "corp\\procure.user" }
    });

    await expect(Reflect.apply(controller.updateStageInput, controller, [created.id, "PR", {
      fields: { quantity: 5 },
      updatedBy: "corp\\platform.admin",
      expectedVersion: 0
    }, "user", "corp\\procure.user"])).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("validates null bodies, bounded messages, stage names, ids, and conversation text at runtime", async () => {
    const controller = new AgentProcessesController(createService());
    const headers = ["user", "corp\\procure.user"];

    await expect(Promise.resolve().then(() => Reflect.apply(controller.create, controller, [null, ...headers])))
      .rejects.toBeInstanceOf(BadRequestException);
    await expect(Promise.resolve().then(() => Reflect.apply(controller.create, controller, [{
      agentKey: "procure-flow",
      message: "x".repeat(4001),
      initialStage: "INVALID"
    }, ...headers]))).rejects.toBeInstanceOf(BadRequestException);
    await expect(Promise.resolve().then(() => Reflect.apply(controller.get, controller, ["../unsafe", ...headers])))
      .rejects.toBeInstanceOf(BadRequestException);
    await expect(Promise.resolve().then(() => Reflect.apply(controller.appendMessage, controller, ["PF-MISSING", {
      id: "msg-1",
      role: "user",
      text: "",
      createdAt: "not-a-date"
    }, ...headers]))).rejects.toBeInstanceOf(BadRequestException);
    await expect(Promise.resolve().then(() => Reflect.apply(controller.confirm, controller, ["PF-MISSING", {
      previewVersion: 0,
      idempotencyKey: "confirm-without-stage"
    }, ...headers]))).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects externally forged agent conversation messages", async () => {
    const service = createService();
    const controller = new AgentProcessesController(service);
    const created = await service.create({
      agentKey: "procure-flow",
      message: "创建采购申请",
      requester: { domainAccount: mockUserAccount }
    });

    await expect(Promise.resolve().then(() => Reflect.apply(controller.appendMessage, controller, [created.id, {
      id: "forged-agent-message",
      role: "agent",
      text: "伪造的 Agent 回复",
      createdAt: "2026-08-05T01:00:00.000Z"
    }, mockUserRole, mockUserAccount]))).rejects.toBeInstanceOf(BadRequestException);
  });

  it("registers the static pending-task route before the dynamic process route", () => {
    const methodNames = Object.getOwnPropertyNames(AgentProcessesController.prototype);
    expect(methodNames.indexOf("listTasks")).toBeGreaterThan(-1);
    expect(methodNames.indexOf("listTasks")).toBeLessThan(methodNames.indexOf("get"));
    expect(Reflect.getMetadata("path", AgentProcessesController.prototype.listTasks)).toBe("tasks/pending");
  });

  it("patches the current stage input with optimistic version validation and a safe audit event", async () => {
    const service = createService();
    const controller = new AgentProcessesController(service);
    const created = await service.create({
      agentKey: "procure-flow",
      message: "创建采购申请",
      requester: { domainAccount: mockUserAccount }
    });

    const updated = await controller.updateStageInput(created.id, "PR", {
      fields: { material: "HT-1000", quantity: 5 },
      updatedBy: mockUserAccount,
      expectedVersion: 0
    }, mockUserRole, mockUserAccount);

    expect(updated.stages.PR).toMatchObject({
      inputVersion: 1,
      input: expect.objectContaining({ material: "HT-1000", quantity: 5 })
    });
    expect(updated.context.auditEvents).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: "stage.input.updated",
        actor: mockUserAccount,
        metadata: expect.objectContaining({ stage: "PR", inputVersion: 1 })
      })
    ]));
    expect(JSON.stringify(updated.context.auditEvents)).not.toContain("HT-1000");

    await expect(controller.updateStageInput(created.id, "PO", {
      fields: { quantity: 6 },
      updatedBy: mockUserAccount,
      expectedVersion: 1
    }, mockUserRole, mockUserAccount)).rejects.toBeInstanceOf(ConflictException);
    await expect(controller.updateStageInput(created.id, "PR", {
      fields: { quantity: 6 },
      updatedBy: mockUserAccount,
      expectedVersion: 0
    }, mockUserRole, mockUserAccount)).rejects.toBeInstanceOf(BadRequestException);
  });

  it("validates the expected stage inside the same edit transition as expectedVersion", async () => {
    const store = new InMemoryAgentProcessStore();
    const procureFlow = new ProcureFlowService(new ProcureFlowAgentService(), store);
    const current = await procureFlow.create(
      "创建采购订单",
      "corp\\buyer",
      "PO"
    );

    await expect((procureFlow.editStage as unknown as (
      id: string,
      patch: Record<string, unknown>,
      expectedVersion: number,
      decorateContext: undefined,
      expectedStage: string
    ) => Promise<ProcureFlowProcess>)(
      current.id,
      { quantity: 99 },
      0,
      undefined,
      "PR"
    )).rejects.toBeInstanceOf(ConflictException);

    expect((await procureFlow.get(current.id)).stages.PO?.input.quantity).not.toBe(99);
  });

  it("checks a draft through the explicit process check endpoint", async () => {
    const service = createService();
    const controller = new AgentProcessesController(service);
    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: mockUserAccount }
    });

    const checked = await controller.check(
      created.id,
      { checkedBy: mockUserAccount },
      mockUserRole,
      mockUserAccount
    );

    expect(checked.currentStatus).toBe("WaitingUser");
    expect(checked.overallStatus).toBe("NeedsConfirmation");
    expect(checked.context.auditEvents).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: "stage.checked",
        actor: mockUserAccount,
        metadata: expect.objectContaining({ stage: "GR", inputVersion: 0 })
      })
    ]));
  });

  it("lists only pending confirmations assigned to the requested account", async () => {
    const service = createService();
    const controller = new AgentProcessesController(service);
    const assigned = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: mockUserAccount }
    });
    const other = await service.create({
      agentKey: "procure-flow",
      initialStage: "IV",
      message: "PO 4500001234 发票 INV-1，金额 6000，税额 780",
      requester: { domainAccount: "corp\\invoice.user" }
    });
    await service.check(assigned.id, { checkedBy: mockUserAccount });
    await service.check(other.id, { checkedBy: "corp\\invoice.user" });

    const tasks = await controller.listTasks(mockUserAccount, mockUserRole, mockUserAccount);

    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({
      processId: assigned.id,
      agentKey: "procure-flow",
      stage: "GR",
      assignee: mockUserAccount
    });
  });

  it("prevents a normal user from querying another account pending tasks", async () => {
    const controller = new AgentProcessesController(createService());

    await expect(Reflect.apply(controller.listTasks, controller, [
      "corp\\platform.admin",
      "user",
      "corp\\procure.user"
    ])).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("reads and appends process-scoped conversation messages", async () => {
    const service = createService();
    const controller = new AgentProcessesController(service);
    const created = await service.create({
      agentKey: "procure-flow",
      message: "创建采购申请",
      requester: { domainAccount: mockUserAccount }
    });
    const message: AgentConversationMessage = {
      id: "msg-1",
      role: "user",
      text: "数量改成 6",
      createdAt: "2026-08-05T01:00:00.000Z"
    };

    const appended = await controller.appendMessage(created.id, message, mockUserRole, mockUserAccount);
    const conversation = await controller.getConversation(created.id, mockUserRole, mockUserAccount);

    expect(appended).toEqual([message]);
    expect(conversation).toEqual([message]);
    const stored = await service.get(created.id);
    expect(stored.context.auditEvents).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: "conversation.message.appended",
        metadata: expect.objectContaining({ messageId: "msg-1", role: "user" })
      })
    ]));
    expect(JSON.stringify(stored.context.auditEvents)).not.toContain("数量改成 6");
  });

  it("deduplicates a repeated conversation message id", async () => {
    const service = createService();
    const controller = new AgentProcessesController(service);
    const created = await service.create({
      agentKey: "procure-flow",
      message: "创建采购申请",
      requester: { domainAccount: mockUserAccount }
    });
    const message: AgentConversationMessage = {
      id: "msg-dedup",
      role: "user",
      text: "请检查草稿",
      createdAt: "2026-08-05T01:00:00.000Z"
    };

    await controller.appendMessage(created.id, message, mockUserRole, mockUserAccount);
    const duplicate = await controller.appendMessage(created.id, message, mockUserRole, mockUserAccount);

    expect(duplicate).toEqual([message]);
    expect((await controller.getConversation(created.id, mockUserRole, mockUserAccount))).toEqual([message]);
  });

  it("rejects reusing a conversation message id with different content", async () => {
    const service = createService();
    const created = await service.create({
      agentKey: "procure-flow",
      message: "创建采购申请",
      requester: { domainAccount: "corp\\buyer" }
    });
    await service.appendMessage(created.id, {
      id: "msg-conflict",
      role: "user",
      text: "数量 5",
      createdAt: "2026-08-05T01:00:00.000Z"
    });

    await expect(service.appendMessage(created.id, {
      id: "msg-conflict",
      role: "user",
      text: "数量 6",
      createdAt: "2026-08-05T01:00:01.000Z"
    })).rejects.toBeInstanceOf(ConflictException);
  });

  it("preserves different conversation messages appended concurrently", async () => {
    const service = createService();
    const created = await service.create({
      agentKey: "procure-flow",
      message: "创建采购申请",
      requester: { domainAccount: "corp\\buyer" }
    });

    await Promise.all([
      service.appendMessage(created.id, {
        id: "msg-a",
        role: "user",
        text: "第一条",
        createdAt: "2026-08-05T01:00:00.000Z"
      }),
      service.appendMessage(created.id, {
        id: "msg-b",
        role: "user",
        text: "第二条",
        createdAt: "2026-08-05T01:00:01.000Z"
      })
    ]);

    expect((await service.getConversation(created.id)).map((message) => message.id).sort()).toEqual([
      "msg-a",
      "msg-b"
    ]);
  });

  it("creates a ProcureFlow process with platform SAP and LLM mock summaries", async () => {
    const store = new InMemoryAgentProcessStore();
    const save = vi.spyOn(store, "save");
    const service = new AgentProcessesService(
      new ProcureFlowService(new ProcureFlowAgentService(), store)
    );

    const process = await service.create({
      agentKey: "procure-flow",
      message: "创建采购申请",
      requester: { domainAccount: "corp\\demo.user" }
    });

    expect(process.id).toMatch(/^PF-/);
    expect(process.agentKey).toBe("procure-flow");
    expect(process.agentDisplayName).toBe("SAP ProcureFlow Agent");
    expect(process.context.mockMode).toBe(true);
    expect(process.context.sapSystem).toMatchObject({
      systemKey: "s4-dev-300",
      client: "300",
      useMockTools: true,
      writeEnabled: false,
      paymentExecutionEnabled: false,
      credentialRef: "mock-secret:sap-s4-dev-300"
    });
    expect(process.context.llmProvider).toMatchObject({
      llmProviderKey: "anthropic-compatible-default",
      modelName: "deepseek-v4-flash",
      apiKeyRef: "env:ARK_ANTHROPIC_API_KEY"
    });
    expect(process.context.auditEvents).toEqual(
      expect.arrayContaining([expect.objectContaining({ action: "process.created" })])
    );
    expect(JSON.stringify(process.context.auditEvents)).not.toContain("创建采购申请");
    expect(save).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(process)).not.toMatch(/password|apiKey["]|token|Authorization/i);
  });

  it("uses the active SAP and LLM configuration in new process context", async () => {
    const configService = new PlatformConfigService();
    try {
      configService.activateSapSystem("s4-test-600");
      configService.activateLlmProvider("anthropic-compatible-default", { modelName: "procure-flow-test-model" });
      const service = createService();

      const process = await service.create({
        agentKey: "procure-flow",
        message: "创建采购申请",
        requester: { domainAccount: "corp\\demo.user" }
      });

      expect(process.context.sapSystem).toMatchObject({ systemKey: "s4-test-600", client: "600" });
      expect(process.context.llmProvider).toMatchObject({
        llmProviderKey: "anthropic-compatible-default",
        modelName: "procure-flow-test-model"
      });
      expect(JSON.stringify(process)).not.toMatch(/password|apiKey["]|token|Authorization/i);
    } finally {
      configService.activateSapSystem("s4-dev-300");
      configService.activateLlmProvider("anthropic-compatible-default", { modelName: "deepseek-v4-flash" });
    }
  });

  it("captures the active SAP and LLM configuration without executing the draft", async () => {
    const configService = new PlatformConfigService();
    try {
      configService.activateSapSystem("s4-test-600");
      configService.activateLlmProvider("anthropic-compatible-default", { modelName: "procure-flow-test-model" });
      const service = createService();

      const process = await service.create({
        agentKey: "procure-flow",
        message: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15",
        requester: { domainAccount: "corp\\buyer" }
      });

      expect(process.currentStatus).toBe("Collecting");
      expect(process.overallStatus).toBe("Draft");
      expect(process.stages.PR?.sapResult).toBeNull();
      expect(process.context.sapSystem).toMatchObject({ systemKey: "s4-test-600", client: "600" });
      expect(process.context.llmProvider).toMatchObject({
        llmProviderKey: "anthropic-compatible-default",
        modelName: "procure-flow-test-model"
      });
    } finally {
      configService.activateSapSystem("s4-dev-300");
      configService.activateLlmProvider("anthropic-compatible-default", { modelName: "deepseek-v4-flash" });
    }
  });

  it("keeps a write-disabled real SAP process as an unexecuted draft", async () => {
    const configService = new PlatformConfigService();
    const service = createService();

    configService.activateSapSystem("s4-dev-300");
    const process = await service.create({
      agentKey: "procure-flow",
      message: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15",
      requester: { domainAccount: "corp\\buyer" }
    });
    process.context.sapSystem = {
      ...(process.context.sapSystem as Record<string, unknown>),
      useMockTools: false,
      writeEnabled: false
    };

    expect(process.currentStage).toBe("PR");
    expect(process.currentStatus).toBe("Collecting");
    expect(process.overallStatus).toBe("Draft");
    expect(process.stages.PR?.sapResult).toBeNull();
  });

  it("rejects unknown agent keys", async () => {
    const service = createService();

    await expect(
      service.create({
        agentKey: "inventory",
        message: "查询库存",
        requester: { domainAccount: "corp\\demo.user" }
      })
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("lists and gets created platform processes", async () => {
    const service = createService();

    const created = await service.create({
      agentKey: "procure-flow",
      message: "创建采购申请",
      requester: { domainAccount: "corp\\demo.user" }
    });

    expect((await service.list()).map((process) => process.id)).toContain(created.id);
    expect((await service.get(created.id)).context.sapSystem).toMatchObject({ systemKey: "s4-dev-300" });
  });

  it("creates a high-risk GR as an unconfirmed draft", async () => {
    const service = createService();

    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: mockUserAccount }
    });

    expect(created.currentStage).toBe("GR");
    expect(created.currentStatus).toBe("Collecting");
    expect(created.overallStatus).toBe("Draft");
    expect(created.stages.GR?.confirmation).toBeNull();
    expect(created.stages.GR?.sapResult).toBeNull();
    expect(created.context.auditEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: "process.created", actor: mockUserAccount })
      ])
    );
  });

  it("rejects stale confirmation before Tool execution or confirmed audit", async () => {
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const runSelectedTool = vi.spyOn(agent, "runSelectedTool");
    const procureFlow = new ProcureFlowService(agent, store);
    const service = new AgentProcessesService(procureFlow);
    const controller = new AgentProcessesController(service);
    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: mockUserAccount }
    });
    const waiting = await procureFlow.check(created.id);
    await store.save({
      ...waiting,
      stages: {
        ...waiting.stages,
        GR: { ...waiting.stages.GR!, inputVersion: waiting.stages.GR!.inputVersion + 1 }
      }
    });

    await expect(
      controller.confirm(created.id, {
        stage: "GR",
        confirmedBy: mockUserAccount,
        comment: "stale preview",
        previewVersion: waiting.stages.GR!.confirmation!.previewVersion,
        idempotencyKey: "confirm-stale-1"
      }, mockUserRole, mockUserAccount)
    ).rejects.toBeInstanceOf(ConflictException);

    const stored = await procureFlow.get(created.id);
    expect(runSelectedTool).not.toHaveBeenCalled();
    expect(stored.context.auditEvents).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ action: "process.confirmed" })])
    );
    expect(stored.currentStatus).toBe("WaitingUser");
    expect(stored.stages.GR?.sapResult).toBeNull();
  });

  it("rejects a supplied confirmation preview version that is already stale", async () => {
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const runSelectedTool = vi.spyOn(agent, "runSelectedTool");
    const service = new AgentProcessesService(new ProcureFlowService(agent, store));
    const controller = new AgentProcessesController(service);
    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: mockUserAccount }
    });
    const waiting = await service.check(created.id, { checkedBy: mockUserAccount });

    await expect(controller.confirm(created.id, {
      stage: "GR",
      confirmedBy: mockUserAccount,
      previewVersion: waiting.stages.GR!.confirmation!.previewVersion + 1,
      idempotencyKey: "confirm-stale-supplied"
    }, mockUserRole, mockUserAccount)).rejects.toBeInstanceOf(ConflictException);
    expect(runSelectedTool).not.toHaveBeenCalled();
  });

  it("returns the existing confirmation result for the same idempotency key without a second Tool call", async () => {
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const runSelectedTool = vi.spyOn(agent, "runSelectedTool");
    const service = new AgentProcessesService(new ProcureFlowService(agent, store));
    const controller = new AgentProcessesController(service);
    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: mockUserAccount }
    });
    const waiting = await service.check(created.id, { checkedBy: mockUserAccount });
    const request = {
      stage: "GR" as const,
      confirmedBy: mockUserAccount,
      comment: "确认收货",
      previewVersion: waiting.stages.GR!.confirmation!.previewVersion,
      idempotencyKey: "confirm-gr-1"
    };

    const first = await controller.confirm(created.id, request, mockUserRole, mockUserAccount);
    const duplicate = await controller.confirm(created.id, request, mockUserRole, mockUserAccount);

    expect(duplicate).toEqual(first);
    expect(runSelectedTool).toHaveBeenCalledTimes(1);
    expect(first.context.auditEvents).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: "process.confirmed",
        actor: mockUserAccount,
        metadata: expect.objectContaining({
          stage: "GR",
          inputVersion: 0,
          idempotencyKey: "confirm-gr-1"
        })
      })
    ]));
  });

  it("requires the authenticated owner to be the high-risk confirmation actor", async () => {
    const service = createService();
    const controller = new AgentProcessesController(service);
    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: "corp\\procure.user" }
    });
    const waiting = await service.check(created.id, { checkedBy: "corp\\procure.user" });

    await expect(Reflect.apply(controller.confirm, controller, [created.id, {
      stage: "GR",
      confirmedBy: "corp\\platform.admin",
      previewVersion: waiting.stages.GR!.confirmation!.previewVersion,
      idempotencyKey: "spoofed-confirmation"
    }, "user", "corp\\procure.user"])).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("rejects reusing a confirmation idempotency key for different input", async () => {
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const runSelectedTool = vi.spyOn(agent, "runSelectedTool");
    const service = new AgentProcessesService(new ProcureFlowService(agent, store));
    const controller = new AgentProcessesController(service);
    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: mockUserAccount }
    });
    const waiting = await service.check(created.id, { checkedBy: mockUserAccount });
    const previewVersion = waiting.stages.GR!.confirmation!.previewVersion;

    await controller.confirm(created.id, {
      stage: "GR",
      confirmedBy: mockUserAccount,
      comment: "确认收货",
      previewVersion,
      idempotencyKey: "confirm-reused"
    }, mockUserRole, mockUserAccount);

    await expect(controller.confirm(created.id, {
      stage: "GR",
      confirmedBy: mockUserAccount,
      comment: "不同请求",
      previewVersion,
      idempotencyKey: "confirm-reused"
    }, mockUserRole, mockUserAccount)).rejects.toBeInstanceOf(ConflictException);
    expect(runSelectedTool).toHaveBeenCalledTimes(1);
  });

  it("replays the original confirmation after later stage advance without re-fingerprinting mutable state", async () => {
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const runSelectedTool = vi.spyOn(agent, "runSelectedTool");
    const service = new AgentProcessesService(new ProcureFlowService(agent, store));
    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: "corp\\receiver" }
    });
    const waiting = await service.check(created.id, { checkedBy: "corp\\receiver" });
    const request = {
      stage: "GR" as const,
      confirmedBy: "corp\\receiver",
      comment: "确认收货",
      previewVersion: waiting.stages.GR!.confirmation!.previewVersion,
      idempotencyKey: "confirm-replay-after-advance"
    };
    await service.confirm(created.id, request);
    const advanced = await service.advance(created.id);

    const replayed = await service.confirm(created.id, request);

    expect(replayed).toEqual(advanced);
    expect(replayed.currentStage).toBe("IV");
    expect(runSelectedTool).toHaveBeenCalledTimes(1);
  });

  it("rejects reusing a confirmation idempotency key for another stage", async () => {
    const service = createService();
    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: "corp\\receiver" }
    });
    const waiting = await service.check(created.id, { checkedBy: "corp\\receiver" });
    const key = "confirm-stage-bound";

    await service.confirm(created.id, {
      stage: "GR",
      confirmedBy: "corp\\receiver",
      previewVersion: waiting.stages.GR!.confirmation!.previewVersion,
      idempotencyKey: key
    });
    await service.advance(created.id);

    await expect(service.confirm(created.id, {
      stage: "IV",
      confirmedBy: "corp\\receiver",
      previewVersion: 0,
      idempotencyKey: key
    })).rejects.toBeInstanceOf(ConflictException);
  });

  it("rejects messages during Tool execution, persists the result, and accepts a retry afterward", async () => {
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const originalRun = agent.runSelectedTool.bind(agent);
    const started = deferred<void>();
    const release = deferred<void>();
    const execute = vi.fn(async (): Promise<SapActionResult> => {
      started.resolve();
      await release.promise;
      return {
        success: true,
        businessObjectType: "GR",
        documentNumber: "5000099999",
        messages: [{ type: "S", message: "收货成功" }]
      };
    });
    vi.spyOn(agent, "runSelectedTool").mockImplementation((process) =>
      originalRun(process, () => ({
        agentKey: "procure-flow",
        name: "post_goods_receipt",
        stage: "GR",
        description: "concurrency fixture",
        riskLevel: "high",
        defaultExecution: "confirm",
        check: async () => ({
          ready: true,
          missingFields: [],
          warnings: [],
          requiresConfirmation: true,
          preview: {}
        }),
        execute
      }))
    );
    const service = new AgentProcessesService(new ProcureFlowService(agent, store));
    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: "corp\\receiver" }
    });
    const waiting = await service.check(created.id, { checkedBy: "corp\\receiver" });
    const confirmation = service.confirm(created.id, {
      stage: "GR",
      confirmedBy: "corp\\receiver",
      previewVersion: waiting.stages.GR!.confirmation!.previewVersion,
      idempotencyKey: "confirm-with-conversation"
    });
    await started.promise;
    const runningRevision = (await service.get(created.id)).revision;

    await expect(service.appendMessage(created.id, {
      id: "msg-during-tool",
      role: "user",
      text: "执行中补充说明",
      createdAt: "2026-08-05T01:00:00.000Z"
    })).rejects.toBeInstanceOf(ConflictException);
    expect((await service.get(created.id)).revision).toBe(runningRevision);
    release.resolve();
    const completed = await confirmation;

    expect(execute).toHaveBeenCalledTimes(1);
    expect(completed.stages.GR?.sapResult?.documentNumber).toBe("5000099999");
    expect(completed.conversationMessages).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "msg-during-tool" })
    ]));
    const retried = await service.appendMessage(created.id, {
      id: "msg-during-tool",
      role: "user",
      text: "执行中补充说明",
      createdAt: "2026-08-05T01:00:00.000Z"
    });
    expect(retried).toEqual(expect.arrayContaining([expect.objectContaining({ id: "msg-during-tool" })]));
    expect((await service.get(created.id)).stages.GR?.sapResult?.documentNumber).toBe("5000099999");
  });

  it("allows only one concurrent confirmation to execute the Tool", async () => {
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const runSelectedTool = vi.spyOn(agent, "runSelectedTool");
    const procureFlow = new ProcureFlowService(agent, store);
    const created = await procureFlow.create(
      "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      "corp\\receiver",
      "GR"
    );
    const waiting = await procureFlow.check(created.id);

    const confirmations = await Promise.allSettled([
      procureFlow.confirm(waiting.id, "corp\\receiver"),
      procureFlow.confirm(waiting.id, "corp\\receiver")
    ]);

    expect(runSelectedTool).toHaveBeenCalledTimes(1);
    expect(confirmations.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(confirmations.filter((result) => result.status === "rejected")).toHaveLength(1);
    await expect(procureFlow.get(waiting.id)).resolves.toMatchObject({ currentStatus: "Done", revision: 3 });
  });

  it("persists confirmed audit context in the durable Running claim and Tool result", async () => {
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const runSelectedTool = agent.runSelectedTool.bind(agent);
    let claimed: ProcureFlowProcess | undefined;
    vi.spyOn(agent, "runSelectedTool").mockImplementation(async (process) => {
      claimed = process;
      return runSelectedTool(process);
    });
    const procureFlow = new ProcureFlowService(agent, store);
    const service = new AgentProcessesService(procureFlow);
    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: "corp\\receiver" }
    });
    const waiting = await service.check(created.id, { checkedBy: "corp\\receiver" });

    const result = await service.confirm(created.id, {
      stage: "GR",
      confirmedBy: "corp\\receiver",
      comment: "确认收货",
      previewVersion: waiting.stages.GR!.confirmation!.previewVersion,
      idempotencyKey: "confirm-audit-claim"
    });

    expect(claimed?.currentStatus).toBe("Running");
    expect(claimed?.context.auditEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: "process.confirmed", actor: "corp\\receiver" })
      ])
    );
    expect(result.context.auditEvents).toEqual(
      expect.arrayContaining([expect.objectContaining({ action: "process.confirmed" })])
    );
  });

  it("uses the creation-time SAP target when active configuration changes before confirmation", async () => {
    const configService = new PlatformConfigService();
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const runSelectedTool = agent.runSelectedTool.bind(agent);
    let toolContext: ToolContext | undefined;
    const tool: SapBusinessTool<Record<string, unknown>, SapActionResult> = {
      agentKey: "procure-flow",
      name: "post_goods_receipt",
      stage: "GR",
      description: "runtime target fixture",
      riskLevel: "high",
      defaultExecution: "confirm",
      check: async () => ({
        ready: true,
        missingFields: [],
        warnings: [],
        requiresConfirmation: true,
        preview: {}
      }),
      execute: vi.fn(async (_input, context): Promise<SapActionResult> => {
        toolContext = context;
        return {
          success: true,
          businessObjectType: "GR",
          messages: []
        };
      })
    };
    vi.spyOn(agent, "runSelectedTool").mockImplementation((process) =>
      runSelectedTool(process, () => tool)
    );
    const procureFlow = new ProcureFlowService(agent, store);
    const service = new AgentProcessesService(procureFlow);

    try {
      configService.activateSapSystem("s4-dev-300");
      const created = await service.create({
        agentKey: "procure-flow",
        initialStage: "GR",
        message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
        requester: { domainAccount: "corp\\receiver" }
      });
      const waiting = await service.check(created.id, { checkedBy: "corp\\receiver" });
      configService.activateSapSystem("s4-test-600");
      configService.activateLlmProvider("openai-compatible-default");

      const confirmed = await service.confirm(created.id, {
        stage: "GR",
        confirmedBy: "corp\\receiver",
        previewVersion: waiting.stages.GR!.confirmation!.previewVersion,
        idempotencyKey: "confirm-runtime-snapshot"
      });

      expect(toolContext).toMatchObject({ sapSystemId: "s4-dev-300", sapClient: "300" });
      expect(toolContext?.llmProvider).toMatchObject({
        llmProviderKey: "anthropic-compatible-default",
        modelName: "deepseek-v4-flash"
      });
      expect(confirmed.context.sapSystem).toMatchObject({ systemKey: "s4-dev-300", client: "300" });
      expect(confirmed.context.llmProvider).toMatchObject({
        llmProviderKey: "anthropic-compatible-default",
        modelName: "deepseek-v4-flash"
      });
      expect(confirmed.context.mockMode).toBe(true);
    } finally {
      configService.activateSapSystem("s4-dev-300");
      configService.activateLlmProvider("anthropic-compatible-default", { modelName: "deepseek-v4-flash" });
    }
  });

  it("persists advanced audit context in the next-stage CAS transition", async () => {
    const configService = new PlatformConfigService();
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const procureFlow = new ProcureFlowService(agent, store);
    const service = new AgentProcessesService(procureFlow);
    try {
      configService.activateSapSystem("s4-dev-300");
      const created = await service.create({
        agentKey: "procure-flow",
        message: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15",
        requester: { domainAccount: "corp\\buyer" }
      });
      await procureFlow.check(created.id);
      const compareAndSet = vi.spyOn(store, "compareAndSet");
      configService.activateSapSystem("s4-test-600");

      const advanced = await service.advance(created.id);

      const casNext = compareAndSet.mock.calls[0]?.[3] as ProcureFlowProcess;
      expect(casNext.context.auditEvents).toEqual(
        expect.arrayContaining([expect.objectContaining({ action: "process.advanced" })])
      );
      expect(advanced.context.auditEvents).toEqual(
        expect.arrayContaining([expect.objectContaining({ action: "process.advanced" })])
      );
      expect(advanced.context.sapSystem).toMatchObject({ systemKey: "s4-dev-300", client: "300" });
    } finally {
      configService.activateSapSystem("s4-dev-300");
    }
  });

  it("rejects a stale confirmation transition through compareAndSet", async () => {
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const procureFlow = new ProcureFlowService(agent, store);
    const service = new AgentProcessesService(procureFlow);
    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: "corp\\receiver" }
    });
    await procureFlow.check(created.id);

    const waiting = await procureFlow.get(created.id);
    const staleConfirmation = advanceProcureFlowProcess(waiting, {
      type: "USER_CONFIRMED",
      confirmedBy: "corp\\receiver"
    });
    const edited = await procureFlow.editStage(created.id, { quantity: 6 }, 0);
    const staleResult = await store.compareAndSet(
      waiting.agentKey,
      waiting.id,
      waiting.revision,
      staleConfirmation
    );

    const stored = await procureFlow.get(created.id);
    expect(staleResult).toBeUndefined();
    expect(stored.revision).toBe(edited.revision);
    expect(stored.currentStatus).toBe("Collecting");
    expect(stored.stages.GR?.inputVersion).toBe(1);
  });

  it("creates a complete ProcureFlow PR as a draft without starting the mock flow", async () => {
    const service = createService();

    const pr = await service.create({
      agentKey: "procure-flow",
      message: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15",
      requester: { domainAccount: "corp\\buyer" }
    });
    expect(pr.currentStage).toBe("PR");
    expect(pr.currentStatus).toBe("Collecting");
    expect(pr.overallStatus).toBe("Draft");
    expect(pr.stages.PR?.sapResult).toBeNull();
    expect(pr.context.auditEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: "process.created" })
      ])
    );
  });
});
