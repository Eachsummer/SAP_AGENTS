import { BadRequestException, ConflictException } from "@nestjs/common";
import type { SapBusinessTool } from "@sap-agents/shared";
import { describe, expect, it, vi } from "vitest";
import { InMemoryAgentProcessStore } from "../../platform/processes/in-memory-agent-process.store.js";
import { ProcureFlowAgentService } from "../procure-flow.agent.js";
import { ProcureFlowService } from "../procure-flow.service.js";
import {
  advanceProcureFlowProcess,
  checkProcureFlowStage,
  createInitialProcess,
  editProcureFlowStage
} from "../procure-flow.state-machine.js";

const completePrMessage = "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15";

describe("ProcureFlow draft review boundary", () => {
  it("creates a complete PR as an unexecuted draft", () => {
    const process = createInitialProcess({
      processId: "PF-DEV-1",
      domainAccount: "corp\\lin",
      message: completePrMessage
    });

    expect(process.currentStatus).toBe("Collecting");
    expect(process.overallStatus).toBe("Draft");
    expect(process.revision).toBe(0);
    expect(process.stages.PR).toMatchObject({
      inputVersion: 0,
      input: { material: "HT-1000", quantity: 5, plant: "1000", deliveryDate: "2026-06-15" },
      sapResult: null
    });
    expect(process.conversationMessages).toEqual([]);
  });

  it("checks a ready PR into Running with a versioned execution key", () => {
    const process = createInitialProcess({
      processId: "PF-DEV-2",
      domainAccount: "corp\\lin",
      message: completePrMessage
    });

    const checked = checkProcureFlowStage(process);

    expect(checked.currentStatus).toBe("Running");
    expect(checked.overallStatus).toBe("InProgress");
    expect(checked.stages.PR?.selectedTool).toBe("create_purchase_requisition");
    expect(checked.stages.PR?.executionKey).toBe("PF-DEV-2:PR:0");
  });

  it("checks a ready PO into Running with a versioned execution key", () => {
    const process = createInitialProcess({
      processId: "PF-PO-READY",
      domainAccount: "corp\\buyer",
      currentStage: "PO",
      message: "供应商 V1000，物料 HT-1000，数量 5，工厂 1000，交期 2026-06-15"
    });

    const checked = checkProcureFlowStage(process);

    expect(checked.currentStatus).toBe("Running");
    expect(checked.overallStatus).toBe("InProgress");
    expect(checked.stages.PO?.selectedTool).toBe("create_purchase_order");
    expect(checked.stages.PO?.executionKey).toBe("PF-PO-READY:PO:0");
  });

  it("keeps a missing-field check in Collecting and marks the process NeedsInput", () => {
    const process = createInitialProcess({
      processId: "PF-DEV-3",
      domainAccount: "corp\\lin",
      message: "帮我创建一个采购申请"
    });

    const checked = checkProcureFlowStage(process);

    expect(checked.currentStatus).toBe("Collecting");
    expect(checked.overallStatus).toBe("NeedsInput");
    expect(checked.stages.PR?.missingFields).toContain("material");
    expect(checked.stages.PR?.sapResult).toBeNull();
  });

  it("saves a draft on create without invoking a Business Tool", async () => {
    const agent = new ProcureFlowAgentService();
    const runSelectedTool = vi.spyOn(agent, "runSelectedTool");
    const service = new ProcureFlowService(agent, new InMemoryAgentProcessStore());

    const created = await service.create(completePrMessage, "corp\\buyer");

    expect(created.currentStatus).toBe("Collecting");
    expect(created.overallStatus).toBe("Draft");
    expect(created.stages.PR?.sapResult).toBeNull();
    expect(runSelectedTool).not.toHaveBeenCalled();
  });

  it("executes a checked low-risk stage but leaves a checked high-risk stage waiting", async () => {
    const agent = new ProcureFlowAgentService();
    const runSelectedTool = vi.spyOn(agent, "runSelectedTool");
    const service = new ProcureFlowService(agent, new InMemoryAgentProcessStore());
    const prDraft = await service.create(completePrMessage, "corp\\buyer");

    const prResult = await service.check(prDraft.id);

    expect(runSelectedTool).toHaveBeenCalledTimes(1);
    expect(prResult.currentStatus).toBe("Done");
    expect(prResult.revision).toBe(2);

    const grDraft = await service.create(
      "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      "corp\\receiver",
      "GR"
    );
    runSelectedTool.mockClear();

    const grWaiting = await service.check(grDraft.id);

    expect(grWaiting.currentStatus).toBe("WaitingUser");
    expect(grWaiting.revision).toBe(1);
    expect(runSelectedTool).not.toHaveBeenCalled();
  });

  it("rejects an edit when the expected stage input version conflicts", async () => {
    const service = new ProcureFlowService(new ProcureFlowAgentService(), new InMemoryAgentProcessStore());
    const created = await service.create(completePrMessage, "corp\\buyer");

    await expect(service.editStage(created.id, { quantity: 6 }, 4)).rejects.toBeInstanceOf(BadRequestException);
  });

  it("persists a successful edit when the expected input version matches", async () => {
    const store = new InMemoryAgentProcessStore();
    const service = new ProcureFlowService(new ProcureFlowAgentService(), store);
    const created = await service.create(completePrMessage, "corp\\buyer");

    const edited = await service.editStage(created.id, { quantity: 6 }, 0);
    const stored = await store.get<typeof edited>("procure-flow", created.id);

    expect(edited.currentStatus).toBe("Collecting");
    expect(edited.revision).toBe(1);
    expect(edited.stages.PR?.inputVersion).toBe(1);
    expect(edited.stages.PR?.input.quantity).toBe(6);
    expect(stored?.stages.PR?.inputVersion).toBe(1);
    expect(stored?.stages.PR?.input.quantity).toBe(6);
  });

  it("allows only one of two concurrent same-version edits to persist", async () => {
    const service = new ProcureFlowService(new ProcureFlowAgentService(), new InMemoryAgentProcessStore());
    const created = await service.create(completePrMessage, "corp\\buyer");

    const edits = await Promise.allSettled([
      service.editStage(created.id, { quantity: 6 }, 0),
      service.editStage(created.id, { quantity: 7 }, 0)
    ]);

    expect(edits.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(edits.filter((result) => result.status === "rejected")).toHaveLength(1);
    expect((edits.find((result) => result.status === "rejected") as PromiseRejectedResult).reason).toBeInstanceOf(
      ConflictException
    );
  });

  it("increments the version, recomputes missing fields, and invalidates a waiting confirmation", () => {
    const waiting = checkProcureFlowStage(
      createInitialProcess({
        processId: "PF-DEV-4",
        domainAccount: "corp\\lin",
        currentStage: "GR",
        message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001"
      })
    );

    const edited = editProcureFlowStage(waiting, { material: "" });

    expect(edited.currentStatus).toBe("Collecting");
    expect(edited.stages.GR).toMatchObject({
      inputVersion: 1,
      input: { material: "" },
      missingFields: ["material"],
      confirmation: null,
      sapResult: null
    });
    expect(edited.stages.GR?.confirmedInputVersion).toBeUndefined();
    expect(edited.stages.GR?.executionKey).toBeUndefined();
  });

  it("rejects edits to Running and Done stages without erasing their state", () => {
    const running = checkProcureFlowStage(
      createInitialProcess({ processId: "PF-NO-EDIT", domainAccount: "corp\\lin", message: completePrMessage })
    );
    const done = advanceProcureFlowProcess(running, { type: "SAP_RESULT", success: true });

    expect(() => editProcureFlowStage(running, { quantity: 6 })).toThrow(/Running/);
    expect(() => editProcureFlowStage(done, { quantity: 6 })).toThrow(/Done/);
    expect(running.stages.PR?.executionKey).toBe("PF-NO-EDIT:PR:0");
    expect(done.stages.PR?.sapResult?.success).toBe(true);
  });

  it("allows only one of two concurrent checks to execute the Tool", async () => {
    const agent = new ProcureFlowAgentService();
    const runSelectedTool = vi.spyOn(agent, "runSelectedTool");
    const service = new ProcureFlowService(agent, new InMemoryAgentProcessStore());
    const created = await service.create(completePrMessage, "corp\\buyer");

    const checks = await Promise.allSettled([service.check(created.id), service.check(created.id)]);

    expect(runSelectedTool).toHaveBeenCalledTimes(1);
    expect(checks.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(checks.filter((result) => result.status === "rejected")).toHaveLength(1);
    await expect(service.get(created.id)).resolves.toMatchObject({ currentStatus: "Done", revision: 2 });
  });

  it("leaves a durable Running claim when Tool execution throws", async () => {
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    vi.spyOn(agent, "runSelectedTool").mockRejectedValueOnce(new Error("transport outcome uncertain"));
    const service = new ProcureFlowService(agent, store);
    const created = await service.create(completePrMessage, "corp\\buyer");

    await expect(service.check(created.id)).rejects.toThrow("transport outcome uncertain");

    const stored = await service.get(created.id);
    expect(stored.currentStatus).toBe("Running");
    expect(stored.revision).toBe(1);
    expect(stored.stages.PR?.executionKey).toBe(`${stored.id}:PR:0`);
    expect(stored.stages.PR?.sapResult).toBeNull();
  });

  it.each([
    ["wrong process", "OTHER-PROCESS:PR:0"],
    ["wrong stage", "PF-EXECUTION-KEY:PO:0"],
    ["stale version", "PF-EXECUTION-KEY:PR:9"]
  ])("rejects a %s execution key before Tool execution", async (_case, executionKey) => {
    const agent = new ProcureFlowAgentService();
    const execute = vi.fn();
    const running = checkProcureFlowStage(
      createInitialProcess({ processId: "PF-EXECUTION-KEY", domainAccount: "corp\\lin", message: completePrMessage })
    );
    const malformed = {
      ...running,
      stages: {
        ...running.stages,
        PR: { ...running.stages.PR!, executionKey }
      }
    };
    const tool: SapBusinessTool<Record<string, unknown>, never> = {
      agentKey: "procure-flow",
      name: "create_purchase_requisition",
      stage: "PR",
      description: "execution key fixture",
      riskLevel: "low",
      defaultExecution: "auto",
      check: async () => ({
        ready: true,
        missingFields: [],
        warnings: [],
        requiresConfirmation: false,
        preview: {}
      }),
      execute
    };

    await expect(agent.runSelectedTool(malformed, () => tool)).rejects.toThrow(/executionKey/);
    expect(execute).not.toHaveBeenCalled();
  });

  it("does not execute a high-risk Running stage without confirmation for its current input", async () => {
    const agent = new ProcureFlowAgentService();
    const waiting = checkProcureFlowStage(
      createInitialProcess({
        processId: "PF-GR-GATE",
        domainAccount: "corp\\receiver",
        currentStage: "GR",
        message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001"
      })
    );
    const unsafeRunning = {
      ...waiting,
      currentStatus: "Running" as const,
      stages: {
        ...waiting.stages,
        GR: {
          ...waiting.stages.GR!,
          status: "Running" as const,
          executionKey: "PF-GR-GATE:GR:0"
        }
      }
    };

    await expect(agent.runSelectedTool(unsafeRunning)).rejects.toThrow(/confirmation/);
  });

  it("completes a confirmed current-version GR with the mock Business Tool", async () => {
    const agent = new ProcureFlowAgentService();
    const waiting = checkProcureFlowStage(
      agent.start({
        domainAccount: "corp\\receiver",
        currentStage: "GR",
        message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001"
      })
    );
    const running = advanceProcureFlowProcess(waiting, {
      type: "USER_CONFIRMED",
      confirmedBy: "corp\\receiver"
    });

    const completed = await agent.runSelectedTool(running);

    expect(running.currentStatus).toBe("Running");
    expect(running.stages.GR?.confirmedInputVersion).toBe(running.stages.GR?.inputVersion);
    expect(completed.currentStatus).toBe("Done");
    expect(completed.stages.GR?.sapResult?.documentNumber).toBe("5000012345");
  });

  it("rejects a mismatched Tool descriptor before execute", async () => {
    const agent = new ProcureFlowAgentService();
    const execute = vi.fn();
    const running = checkProcureFlowStage(
      createInitialProcess({ processId: "PF-TOOL-MISMATCH", domainAccount: "corp\\lin", message: completePrMessage })
    );
    const mismatchedTool: SapBusinessTool<Record<string, unknown>, never> = {
      agentKey: "other-agent",
      name: "create_purchase_requisition",
      stage: "PO",
      description: "mismatched fixture",
      riskLevel: "low",
      defaultExecution: "auto",
      check: async () => ({
        ready: true,
        missingFields: [],
        warnings: [],
        requiresConfirmation: false,
        preview: {}
      }),
      execute
    };

    await expect(agent.runSelectedTool(running, () => mismatchedTool)).rejects.toThrow(/does not match/);
    expect(execute).not.toHaveBeenCalled();
  });

  it("persists deterministic pre-execution validation failure as Error", async () => {
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const execute = vi.fn();
    const runSelectedTool = agent.runSelectedTool.bind(agent);
    const mismatchedTool: SapBusinessTool<Record<string, unknown>, never> = {
      agentKey: "other-agent",
      name: "create_purchase_requisition",
      stage: "PO",
      description: "mismatched fixture",
      riskLevel: "low",
      defaultExecution: "auto",
      check: async () => ({
        ready: true,
        missingFields: [],
        warnings: [],
        requiresConfirmation: false,
        preview: {}
      }),
      execute
    };
    vi.spyOn(agent, "runSelectedTool").mockImplementation((process) =>
      runSelectedTool(process, () => mismatchedTool)
    );
    const service = new ProcureFlowService(agent, store);
    const created = await service.create(completePrMessage, "corp\\buyer");

    await expect(service.check(created.id)).rejects.toThrow(/does not match/);

    const stored = await service.get(created.id);
    expect(execute).not.toHaveBeenCalled();
    expect(stored.currentStatus).toBe("Error");
    expect(stored.overallStatus).toBe("Error");
    expect(stored.revision).toBe(2);
    expect(stored.stages.PR?.sapResult).toMatchObject({ success: false });
  });

  it("persists an invalid claimed execution key as Error before Tool execute starts", async () => {
    const store = new InMemoryAgentProcessStore();
    const agent = new ProcureFlowAgentService();
    const runSelectedTool = agent.runSelectedTool.bind(agent);
    vi.spyOn(agent, "runSelectedTool").mockImplementation((process) =>
      runSelectedTool({
        ...process,
        stages: {
          ...process.stages,
          PR: { ...process.stages.PR!, executionKey: `OTHER:${process.currentStage}:0` }
        }
      })
    );
    const service = new ProcureFlowService(agent, store);
    const created = await service.create(completePrMessage, "corp\\buyer");

    await expect(service.check(created.id)).rejects.toThrow(/executionKey/);

    const stored = await service.get(created.id);
    expect(stored.currentStatus).toBe("Error");
    expect(stored.revision).toBe(2);
    expect(stored.stages.PR?.sapResult).toMatchObject({
      success: false,
      raw: { preExecutionFailure: true }
    });
  });

  it("creates only a Payment proposal/status after durable confirmation", async () => {
    const service = new ProcureFlowService(new ProcureFlowAgentService(), new InMemoryAgentProcessStore());
    const draft = await service.create("供应商 V1000，金额 6000 CNY", "corp\\finance", "PAYMENT");
    const waiting = await service.check(draft.id);

    const completed = await service.confirm(waiting.id, "corp\\finance");

    expect(completed.currentStatus).toBe("Done");
    expect(completed.overallStatus).toBe("Completed");
    expect(completed.stages.PAYMENT?.sapResult?.businessObjectType).toBe("PAYMENT");
    expect(completed.stages.PAYMENT?.sapResult?.messages[0]?.message).toContain("proposal/status");
    expect(completed.stages.PAYMENT?.sapResult?.messages[0]?.message).not.toMatch(/payment executed|direct payment/i);
    expect(completed.stages.PAYMENT?.sapResult?.raw).toMatchObject({ directPaymentExecutionAllowed: false });
  });
});
