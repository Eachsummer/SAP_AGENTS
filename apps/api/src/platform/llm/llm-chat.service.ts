import { Inject, Injectable } from "@nestjs/common";
import { PlatformConfigService } from "../config/platform-config.service.js";

type StreamReplyInput = {
  message: string;
  context?: Record<string, unknown>;
};

@Injectable()
export class LlmChatService {
  constructor(
    @Inject(PlatformConfigService) private readonly config: PlatformConfigService,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  async *streamProcureFlowReply(input: StreamReplyInput): AsyncGenerator<string> {
    const provider = this.config.getSummary().llmProvider;
    if (provider.providerType !== "anthropic-compatible") {
      yield fallbackReply(input.message);
      return;
    }

    const apiKey = resolveApiKey(provider.apiKeyRef);
    if (!apiKey || !provider.baseUrl) {
      yield fallbackReply(input.message);
      return;
    }

    const response = await this.fetchImpl(buildAnthropicMessagesUrl(provider.baseUrl), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "anthropic-version": "2023-06-01",
        "x-api-key": apiKey
      },
      body: JSON.stringify({
        model: provider.modelName,
        max_tokens: 800,
        stream: true,
        system: buildSystemPrompt(),
        messages: [
          {
            role: "user",
            content: buildUserPrompt(input)
          }
        ]
      })
    });

    if (!response.ok || !response.body) {
      yield fallbackReply(input.message);
      return;
    }

    for await (const chunk of parseAnthropicTextDeltas(response.body)) {
      yield chunk;
    }
  }
}

export function buildAnthropicMessagesUrl(baseUrl: string) {
  const trimmed = baseUrl.replace(/\/+$/, "");
  if (trimmed.endsWith("/v1/messages")) return trimmed;
  return `${trimmed}/v1/messages`;
}

async function* parseAnthropicTextDeltas(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split(/\n\n/);
    buffer = events.pop() ?? "";
    for (const event of events) {
      const dataLines = event
        .split(/\n/)
        .map((line) => line.trim())
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim());
      for (const data of dataLines) {
        if (!data || data === "[DONE]") continue;
        const text = parseTextDelta(data);
        if (text) yield text;
      }
    }
  }
}

function parseTextDelta(data: string) {
  try {
    const parsed = JSON.parse(data) as { delta?: { text?: unknown }; content_block?: { text?: unknown }; type?: string };
    if (typeof parsed.delta?.text === "string") return parsed.delta.text;
    if (typeof parsed.content_block?.text === "string") return parsed.content_block.text;
  } catch {
    return "";
  }
  return "";
}

function buildUserPrompt(input: StreamReplyInput) {
  return [
    `用户输入：${input.message}`,
    `流程上下文：${JSON.stringify(input.context ?? {})}`,
    [
      "请基于这次输入给出自然回复。",
      "如果用户在聊采购到付款流程，请结合上下文说明已识别的字段、缺口、风险和下一步。",
      "如果用户问一般知识或平台使用问题，也要正常回答；不要因为不是采购主题就拒答。",
      "如果用户要求执行 SAP 动作，只能说明平台会通过业务 Tool、人工确认和 mock/DEV/Sandbox 边界推进，不能声称已经执行真实生产写入或真实付款。",
      "不要套固定模板；根据语义选择短答、列表、追问或解释。"
    ].join("\n")
  ].join("\n");
}

export function buildSystemPrompt() {
  return [
    "你是 SAP Agent Platform 里的 AI 助手，当前主要服务 SAP ProcureFlow Agent。",
    "你可以回答用户的一般问题、平台使用问题，以及采购到付款流程问题。",
    "当问题属于采购到付款时，帮助理解需求、抽取字段、解释风险、生成下一步建议，并结合流程上下文说明当前状态。",
    "当问题超出采购范围时，也要直接给出有帮助的正常回答；必要时再提醒如果要回到采购流程可以继续描述需求。",
    "不要因为问题不是采购主题就拒绝回答。",
    "不要声称已经直接执行真实生产 SAP 写入；真实写入必须通过 Business Tool、权限、人工确认、SAP RETURN 解析和 commit 边界。",
    "付款第一版只做付款建议和状态跟踪，不声称执行真实付款。",
    "回复使用简洁中文，不套固定模板，不机械输出同样的标题结构。"
  ].join("\n");
}

function resolveApiKey(apiKeyRef: string) {
  if (!apiKeyRef.startsWith("env:")) return undefined;
  const envKey = apiKeyRef.slice(4);
  return process.env[envKey];
}

function fallbackReply(message: string) {
  const trimmed = message.trim();
  return trimmed
    ? `我已收到：${trimmed}。当前会先生成 ProcureFlow 草稿，并提示需要确认的字段；真实 LLM 未就绪时使用本地说明。`
    : "请先输入采购需求，我会帮你生成采购申请草稿并提示下一步。";
}
