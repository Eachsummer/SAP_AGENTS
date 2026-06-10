import { Body, Controller, Get, Inject, Param, Post } from "@nestjs/common";
import { ProcureFlowService } from "./procure-flow.service.js";

@Controller("procure-flow-processes")
export class ProcureFlowController {
  constructor(@Inject(ProcureFlowService) private readonly procureFlow: ProcureFlowService) {}

  @Post()
  create(@Body() body: { message: string; domainAccount?: string }) {
    return this.procureFlow.create(body.message, body.domainAccount);
  }

  @Get()
  list() {
    return this.procureFlow.list();
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.procureFlow.get(id);
  }

  @Post(":id/confirm")
  confirm(@Param("id") id: string, @Body() body: { confirmedBy?: string }) {
    return this.procureFlow.confirm(id, body.confirmedBy);
  }

  @Post(":id/advance")
  advance(@Param("id") id: string) {
    return this.procureFlow.advance(id);
  }
}
