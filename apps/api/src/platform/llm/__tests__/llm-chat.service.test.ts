import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import { PlatformConfigService } from "../../config/platform-config.service.js";
import { buildSystemPrompt, LlmChatService } from "../llm-chat.service.js";

describe("LLM chat service", () => {
  it("streams Anthropic-compatible text deltas through the active provider without exposing the API key", async () => {
    const config = new PlatformConfigService();
    config.updateLlmProvider("anthropic-compatible-default", {
      baseUrl: "https://ark.cn-beijing.volces.com/api/coding",
      apiKeyRef: "env:ARK_ANTHROPIC_API_KEY",
      modelName: "deepseek-v4-flash"
    });
    config.activateLlmProvider("anthropic-compatible-default", { modelName: "deepseek-v4-flash" });
    process.env.ARK_ANTHROPIC_API_KEY = "test-secret-key";

    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(
        [
          'event: content_block_delta',
          'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"我已理解采购需求，"}}',
          "",
          'event: content_block_delta',
          'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"下一步会生成采购申请草稿。"}}',
          "",
          'event: message_stop',
          'data: {"type":"message_stop"}',
          "",
          ""
        ].join("\n"),
        { headers: { "content-type": "text/event-stream" } }
      )
    );

    try {
      const service = new LlmChatService(config, fetchImpl);
      const chunks: string[] = [];
      for await (const chunk of service.streamProcureFlowReply({
        message: "采购 5 台笔记本电脑",
        context: { stage: "PR" }
      })) {
        chunks.push(chunk);
      }

      expect(chunks.join("")).toBe("我已理解采购需求，下一步会生成采购申请草稿。");
      expect(fetchImpl).toHaveBeenCalledWith(
        "https://ark.cn-beijing.volces.com/api/coding/v1/messages",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "anthropic-version": "2023-06-01",
            "x-api-key": "test-secret-key"
          }),
          body: expect.stringContaining('"model":"deepseek-v4-flash"')
        })
      );
      const requestBody = String(fetchImpl.mock.calls[0]?.[1]?.body);
      expect(requestBody).toContain("不要套固定模板");
      expect(requestBody).toContain("不要因为不是采购主题就拒答");
      expect(requestBody).not.toContain("请输出：1.");
      expect(requestBody).not.toContain("只负责理解需求");
      expect(JSON.stringify({ chunks })).not.toContain("test-secret-key");
    } finally {
      delete process.env.ARK_ANTHROPIC_API_KEY;
      config.activateLlmProvider("anthropic-compatible-default", { modelName: "deepseek-v4-flash" });
    }
  });

  it("keeps the platform assistant useful beyond ProcureFlow while preserving SAP execution boundaries", () => {
    const prompt = buildSystemPrompt();

    expect(prompt).toContain("你可以回答用户的一般问题");
    expect(prompt).toContain("不要因为问题不是采购主题就拒绝回答");
    expect(prompt).toContain("真实写入必须通过 Business Tool");
    expect(prompt).toContain("付款第一版只做付款建议和状态跟踪");
    expect(prompt).not.toContain("只负责");
  });
});
