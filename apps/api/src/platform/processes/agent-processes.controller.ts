import { Body, Controller, Get, Headers, Inject, Param, Patch, Post, Query } from "@nestjs/common";
import { authenticateMockRequest } from "../auth/mock-request-auth.js";
import {
  checkProcessRequestSchema,
  confirmProcessRequestSchema,
  conversationMessageRequestSchema,
  createProcessRequestSchema,
  parseProcessRequest,
  processIdSchema,
  processStageSchema,
  updateStageInputRequestSchema
} from "./agent-processes.request-schemas.js";
import { AgentProcessesService } from "./agent-processes.service.js";

@Controller("agent-processes")
export class AgentProcessesController {
  constructor(@Inject(AgentProcessesService) private readonly processes: AgentProcessesService) {}

  @Post()
  create(
    @Body() body: unknown,
    @Headers("x-sap-agent-role") role?: string,
    @Headers("x-sap-agent-account") account?: string
  ) {
    return this.processes.create(
      parseProcessRequest(createProcessRequestSchema, body, "process creation body"),
      authenticateMockRequest(role, account)
    );
  }

  @Get()
  list(
    @Headers("x-sap-agent-role") role?: string,
    @Headers("x-sap-agent-account") account?: string
  ) {
    return this.processes.list(authenticateMockRequest(role, account));
  }

  @Get("tasks/pending")
  listTasks(
    @Query("assignee") assignee: string | undefined,
    @Headers("x-sap-agent-role") role?: string,
    @Headers("x-sap-agent-account") account?: string
  ) {
    return this.processes.listPendingTasks(assignee, authenticateMockRequest(role, account));
  }

  @Get(":id")
  get(
    @Param("id") id: string,
    @Headers("x-sap-agent-role") role?: string,
    @Headers("x-sap-agent-account") account?: string
  ) {
    return this.processes.get(
      parseProcessRequest(processIdSchema, id, "process id"),
      authenticateMockRequest(role, account)
    );
  }

  @Patch(":id/stages/:stage/input")
  updateStageInput(
    @Param("id") id: string,
    @Param("stage") stage: string,
    @Body() body: unknown,
    @Headers("x-sap-agent-role") role?: string,
    @Headers("x-sap-agent-account") account?: string
  ) {
    return this.processes.updateStageInput(
      parseProcessRequest(processIdSchema, id, "process id"),
      parseProcessRequest(processStageSchema, stage, "process stage"),
      parseProcessRequest(updateStageInputRequestSchema, body, "stage input body"),
      authenticateMockRequest(role, account)
    );
  }

  @Post(":id/check")
  check(
    @Param("id") id: string,
    @Body() body: unknown = {},
    @Headers("x-sap-agent-role") role?: string,
    @Headers("x-sap-agent-account") account?: string
  ) {
    return this.processes.check(
      parseProcessRequest(processIdSchema, id, "process id"),
      parseProcessRequest(checkProcessRequestSchema, body ?? {}, "process check body"),
      authenticateMockRequest(role, account)
    );
  }

  @Post(":id/confirm")
  confirm(
    @Param("id") id: string,
    @Body() body: unknown,
    @Headers("x-sap-agent-role") role?: string,
    @Headers("x-sap-agent-account") account?: string
  ) {
    return this.processes.confirm(
      parseProcessRequest(processIdSchema, id, "process id"),
      parseProcessRequest(confirmProcessRequestSchema, body, "confirmation body"),
      authenticateMockRequest(role, account)
    );
  }

  @Post(":id/advance")
  advance(
    @Param("id") id: string,
    @Headers("x-sap-agent-role") role?: string,
    @Headers("x-sap-agent-account") account?: string
  ) {
    return this.processes.advance(
      parseProcessRequest(processIdSchema, id, "process id"),
      authenticateMockRequest(role, account)
    );
  }

  @Get(":id/conversation")
  getConversation(
    @Param("id") id: string,
    @Headers("x-sap-agent-role") role?: string,
    @Headers("x-sap-agent-account") account?: string
  ) {
    return this.processes.getConversation(
      parseProcessRequest(processIdSchema, id, "process id"),
      authenticateMockRequest(role, account)
    );
  }

  @Post(":id/messages")
  appendMessage(
    @Param("id") id: string,
    @Body() body: unknown,
    @Headers("x-sap-agent-role") role?: string,
    @Headers("x-sap-agent-account") account?: string
  ) {
    return this.processes.appendMessage(
      parseProcessRequest(processIdSchema, id, "process id"),
      parseProcessRequest(conversationMessageRequestSchema, body, "conversation message"),
      authenticateMockRequest(role, account)
    );
  }
}
