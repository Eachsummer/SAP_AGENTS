import { Body, Controller, Inject, Post, Res } from "@nestjs/common";
import { LlmChatService } from "./llm-chat.service.js";

type LlmChatStreamRequest = {
  message?: string;
  context?: Record<string, unknown>;
};

type StreamResponse = {
  setHeader(name: string, value: string): void;
  write(chunk: string): void;
  end(): void;
};

@Controller("llm")
export class LlmChatController {
  constructor(@Inject(LlmChatService) private readonly llmChat: LlmChatService) {}

  @Post("chat/stream")
  async streamChat(@Body() body: LlmChatStreamRequest = {}, @Res() response: StreamResponse) {
    response.setHeader("content-type", "text/event-stream; charset=utf-8");
    response.setHeader("cache-control", "no-cache, no-transform");
    response.setHeader("connection", "keep-alive");

    try {
      for await (const chunk of this.llmChat.streamProcureFlowReply({
        message: body.message ?? "",
        context: body.context
      })) {
        response.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
      }
      response.write("event: done\ndata: {}\n\n");
    } catch {
      response.write(`data: ${JSON.stringify({ text: "AI 服务暂不可用，我会先使用本地规则继续协助你推进流程。" })}\n\n`);
      response.write("event: done\ndata: {}\n\n");
    } finally {
      response.end();
    }
  }
}
