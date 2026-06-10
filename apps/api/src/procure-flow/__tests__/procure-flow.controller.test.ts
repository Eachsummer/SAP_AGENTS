import { describe, expect, it } from "vitest";
import { ProcureFlowController } from "../procure-flow.controller.js";

describe("ProcureFlow API route", () => {
  it("uses procure-flow-processes as the public API slug", () => {
    expect(Reflect.getMetadata("path", ProcureFlowController)).toBe("procure-flow-processes");
  });

  it("keeps the ProcureFlow convenience route able to create a process", async () => {
    const controller = new ProcureFlowController({
      create: async (message: string, domainAccount?: string) => ({
        id: "PF-1",
        agentKey: "procure-flow",
        message,
        domainAccount
      })
    } as never);

    const process = await controller.create({ message: "创建采购申请", domainAccount: "corp\\demo.user" });

    expect(process.agentKey).toBe("procure-flow");
  });
});
