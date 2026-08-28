export type AdminConfigTab = "overview" | "sap" | "llm" | "preflight" | "phase4";

export type AdminConfigTabDefinition = {
  id: AdminConfigTab;
  label: string;
  description: string;
};

export const adminConfigTabs: readonly AdminConfigTabDefinition[] = [
  { id: "overview", label: "配置概览", description: "生效配置、连接摘要与生产边界" },
  { id: "sap", label: "SAP 环境", description: "DEV、TEST、PROD 连接配置" },
  { id: "llm", label: "LLM 服务", description: "Provider、地址、模型与密钥引用" },
  { id: "preflight", label: "连接与预检", description: "连接健康、只读和写入检查" },
  { id: "phase4", label: "Phase 4 验收", description: "Readiness、Smoke 与验证证据" }
] as const;

export const defaultAdminConfigTab: AdminConfigTab = "overview";
export const platformToolManagementHref = "/admin/platform-capabilities?tab=tools";
