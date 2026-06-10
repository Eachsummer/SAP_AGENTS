import { Body, Controller, Get, Inject, Param, Post } from "@nestjs/common";
import { AgentProcessesService } from "./agent-processes.service.js";

@Controller("agent-processes")
export class AgentProcessesController {
  constructor(@Inject(AgentProcessesService) private readonly processes: AgentProcessesService) {}

  @Post()
  create(@Body() body: { agentKey: string; message: string; requester?: { domainAccount?: string }; initialStage?: string }) {
    return this.processes.create(body);
  }

  @Get()
  list() {
    return this.processes.list();
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.processes.get(id);
  }

  @Post(":id/confirm")
  confirm(@Param("id") id: string, @Body() body: { confirmedBy?: string; comment?: string }) {
    return this.processes.confirm(id, body);
  }

  @Post(":id/advance")
  advance(@Param("id") id: string) {
    return this.processes.advance(id);
  }
}
