import "reflect-metadata";
import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { AgentProcessesController } from "../agent-processes.controller.js";
import { AgentProcessesService } from "../agent-processes.service.js";
import { InMemoryAgentProcessStore } from "../in-memory-agent-process.store.js";
import { ProcureFlowAgentService } from "../../../procure-flow/procure-flow.agent.js";
import { ProcureFlowService } from "../../../procure-flow/procure-flow.service.js";
import { PlatformConfigService } from "../../config/platform-config.service.js";

function createService() {
  return new AgentProcessesService(new ProcureFlowService(new ProcureFlowAgentService(), new InMemoryAgentProcessStore()));
}

describe("Agent processes API route", () => {
  it("uses agent-processes as the platform process API slug", () => {
    expect(Reflect.getMetadata("path", AgentProcessesController)).toBe("agent-processes");
  });

  it("creates a ProcureFlow process with platform SAP and LLM mock summaries", async () => {
    const service = createService();

    const process = await service.create({
      agentKey: "procure-flow",
      message: "创建采购申请",
      requester: { domainAccount: "corp\\demo.user" }
    });

    expect(process.id).toMatch(/^PF-DEMO-/);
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
      llmProviderKey: "openai-compatible-default",
      modelName: "openai-compatible-model",
      apiKeyRef: "mock-secret:openai-compatible-default"
    });
    expect(JSON.stringify(process)).not.toMatch(/password|apiKey["]|token|Authorization/i);
  });

  it("uses the active SAP and LLM configuration in new process context", async () => {
    const configService = new PlatformConfigService();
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

    configService.activateSapSystem("s4-dev-300");
    configService.activateLlmProvider("openai-compatible-default", { modelName: "openai-compatible-model" });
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

  it("creates high-risk GR in WaitingUser and confirms it through the platform API", async () => {
    const service = createService();

    const created = await service.create({
      agentKey: "procure-flow",
      initialStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
      requester: { domainAccount: "corp\\receiver" }
    });

    expect(created.currentStage).toBe("GR");
    expect(created.currentStatus).toBe("WaitingUser");
    expect(created.pendingConfirmation?.status ?? created.stages.GR?.confirmation?.status).toBe("pending");

    const confirmed = await service.confirm(created.id, {
      confirmedBy: "corp\\receiver",
      comment: "确认执行收货 mock"
    });

    expect(confirmed.currentStage).toBe("GR");
    expect(confirmed.currentStatus).toBe("Done");
    expect(confirmed.stages.GR?.sapResult?.documentNumber).toBe("5000012345");
    expect(confirmed.context.auditEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: "process.created", actor: "corp\\receiver" }),
        expect.objectContaining({ action: "process.confirmed", actor: "corp\\receiver" })
      ])
    );
  });

  it("runs the ProcureFlow mock flow from PR to payment proposal/status", async () => {
    const service = createService();

    const pr = await service.create({
      agentKey: "procure-flow",
      message: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15",
      requester: { domainAccount: "corp\\buyer" }
    });
    expect(pr.currentStage).toBe("PR");
    expect(pr.currentStatus).toBe("Done");
    expect(pr.stages.PR?.sapResult?.documentNumber).toBe("1000000010");

    const po = await service.advance(pr.id);
    expect(po.currentStage).toBe("PO");
    expect(po.currentStatus).toBe("Done");
    expect(po.stages.PO?.sapResult?.documentNumber).toBe("4500001234");

    const grWaiting = await service.advance(pr.id);
    expect(grWaiting.currentStage).toBe("GR");
    expect(grWaiting.currentStatus).toBe("WaitingUser");
    expect(grWaiting.stages.GR?.confirmation?.status).toBe("pending");

    const grDone = await service.confirm(pr.id, { confirmedBy: "corp\\receiver" });
    expect(grDone.currentStage).toBe("GR");
    expect(grDone.currentStatus).toBe("Done");
    expect(grDone.stages.GR?.sapResult?.documentNumber).toBe("5000012345");

    const ivWaiting = await service.advance(pr.id);
    expect(ivWaiting.currentStage).toBe("IV");
    expect(ivWaiting.currentStatus).toBe("WaitingUser");
    expect(ivWaiting.stages.IV?.confirmation?.status).toBe("pending");

    const ivDone = await service.confirm(pr.id, { confirmedBy: "corp\\ap.user" });
    expect(ivDone.currentStage).toBe("IV");
    expect(ivDone.currentStatus).toBe("Done");
    expect(ivDone.stages.IV?.sapResult?.documentNumber).toBe("5105600010");

    const paymentWaiting = await service.advance(pr.id);
    expect(paymentWaiting.currentStage).toBe("PAYMENT");
    expect(paymentWaiting.currentStatus).toBe("WaitingUser");
    expect(paymentWaiting.stages.PAYMENT?.confirmation?.requiredReason).toContain("Payment proposal");

    const paymentDone = await service.confirm(pr.id, { confirmedBy: "corp\\finance" });
    expect(paymentDone.currentStage).toBe("PAYMENT");
    expect(paymentDone.currentStatus).toBe("Done");
    expect(paymentDone.stages.PAYMENT?.sapResult?.documentNumber).toBe("PAY-PROP-2026-0001");
    expect(paymentDone.stages.PAYMENT?.sapResult?.messages[0]?.message).toContain("Payment proposal/status");
    expect(paymentDone.stages.PAYMENT?.sapResult?.messages[0]?.message).not.toMatch(/paid|executed/i);
    expect(paymentDone.context.auditEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: "process.created" }),
        expect.objectContaining({ action: "process.advanced" }),
        expect.objectContaining({ action: "process.confirmed" })
      ])
    );
  });
});
