import { describe, expect, it } from "vitest";
import { adminConfigTabs, defaultAdminConfigTab, platformToolManagementHref } from "./admin-config-tabs";

describe("admin system configuration tabs", () => {
  it("keeps the approved management order and defaults to overview", () => {
    expect(adminConfigTabs.map((tab) => tab.id)).toEqual(["overview", "sap", "llm", "preflight", "phase4"]);
    expect(adminConfigTabs.map((tab) => tab.label)).toEqual(["配置概览", "SAP 环境", "LLM 服务", "连接与预检", "Phase 4 验收"]);
    expect(defaultAdminConfigTab).toBe("overview");
  });

  it("routes duplicate Tool IO work to platform capability governance", () => {
    expect(platformToolManagementHref).toBe("/admin/platform-capabilities?tab=tools");
  });
});
