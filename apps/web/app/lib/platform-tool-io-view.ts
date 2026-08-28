import type { PlatformBusinessToolSummary } from "@sap-agents/shared";
import type { SapToolIoTestOption, SapToolIoTestResult } from "./platform-api";

type BuildToolIoCardsInput = {
  tools: PlatformBusinessToolSummary[];
  options: SapToolIoTestOption[];
  results: Record<string, SapToolIoTestResult>;
  testingToolName: string | null;
};

export type ToolIoCardView = {
  toolName: string;
  description: string;
  stage: string;
  riskLevel: string;
  defaultExecution: string;
  requiresConfirmationByDefault: boolean;
  option?: SapToolIoTestOption;
  canTest: boolean;
  buttonLabel: string;
  sampleInputPairs: { key: string; value: string }[];
  resultSummary?: {
    readiness: string;
    output: string;
    executionMode: string;
    realSapCalled: string;
    message: string;
  };
};

export function buildToolIoCards(input: BuildToolIoCardsInput): ToolIoCardView[] {
  return input.tools.map((tool) => {
    const option = input.options.find((item) => item.toolName === tool.name);
    const result = input.results[tool.name];
    const isTesting = input.testingToolName === tool.name;

    return {
      toolName: tool.name,
      description: tool.description,
      stage: tool.stage,
      riskLevel: tool.riskLevel,
      defaultExecution: tool.defaultExecution,
      requiresConfirmationByDefault: tool.requiresConfirmationByDefault,
      option,
      canTest: Boolean(option) && !isTesting,
      buttonLabel: isTesting ? "测试中" : option ? "测试" : "API 未就绪",
      sampleInputPairs: option ? toSampleInputPairs(option.sampleInput) : [],
      resultSummary: result ? summarizeToolIoResult(result) : undefined
    };
  });
}

export function formatToolInput(input: Record<string, unknown>) {
  return JSON.stringify(input, null, 2);
}

export function parseToolInput(text: string):
  | { ok: true; value: Record<string, unknown>; removedFieldCount?: number }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "请输入有效的 JSON 对象。" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Tool 参数必须是 JSON 对象。" };
  }

  const sanitized = sanitizeRecord(parsed as Record<string, unknown>);
  return {
    ok: true,
    value: sanitized.value,
    ...(sanitized.removedFieldCount > 0 ? { removedFieldCount: sanitized.removedFieldCount } : {})
  };
}

function toSampleInputPairs(input: Record<string, unknown>) {
  return Object.entries(input)
    .filter(([key, value]) => !isSensitiveKey(key) && !isUnsafeValue(value))
    .slice(0, 4)
    .map(([key, value]) => ({ key, value: String(value) }));
}

function summarizeToolIoResult(result: SapToolIoTestResult) {
  const readiness = result.check.ready ? "输入完整" : `缺 ${result.check.missingFields.join(" / ")}`;
  const output = result.executed
    ? result.result?.documentNumber ?? result.result?.businessObjectType ?? "已生成 mock 输出"
    : "未执行输出";
  const message = result.result?.messages?.[0]?.message ?? (result.check.ready ? "Mock IO 测试完成。" : "请补齐必填字段后再测试。");

  return {
    readiness,
    output,
    executionMode: result.execution.mode,
    realSapCalled: result.execution.realSapCalled ? "已调用真实 SAP" : "未调用真实 SAP",
    message
  };
}

function isSensitiveKey(key: string) {
  return /(password|api.?key|token|authorization|secret|credential|certificate|private.?key)/i.test(key);
}

function isUnsafeValue(value: unknown) {
  if (typeof value !== "string") return false;
  return /BAPI_|RFC_|\/sap\/bc\/soap\/rfc|Bearer\s+/i.test(value);
}

function sanitizeRecord(input: Record<string, unknown>) {
  const value: Record<string, unknown> = {};
  let removedFieldCount = 0;

  for (const [key, item] of Object.entries(input)) {
    if (isSensitiveKey(key) || isUnsafeValue(item)) {
      removedFieldCount += 1;
      continue;
    }
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const nested = sanitizeRecord(item as Record<string, unknown>);
      value[key] = nested.value;
      removedFieldCount += nested.removedFieldCount;
      continue;
    }
    value[key] = item;
  }

  return { value, removedFieldCount };
}
