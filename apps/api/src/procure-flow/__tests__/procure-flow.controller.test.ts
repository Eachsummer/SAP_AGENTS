import { GoneException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { ProcureFlowController } from "../procure-flow.controller.js";

describe("ProcureFlow API route", () => {
  it("uses procure-flow-processes as the public API slug", () => {
    expect(Reflect.getMetadata("path", ProcureFlowController)).toBe("procure-flow-processes");
  });

  it("returns 410 for every legacy ProcureFlow operation", async () => {
    const controller = new ProcureFlowController({
      create: async () => ({ id: "unexpected" })
    } as never);

    expect(() => controller.create({ message: "创建采购申请", domainAccount: "corp\\demo.user" }))
      .toThrow(GoneException);
    expect(() => controller.list()).toThrow(GoneException);
    expect(() => controller.get("PF-1")).toThrow(GoneException);
    expect(() => controller.confirm("PF-1", { confirmedBy: "corp\\procure.user" }))
      .toThrow(GoneException);
    expect(() => controller.advance("PF-1")).toThrow(GoneException);
  });
});
