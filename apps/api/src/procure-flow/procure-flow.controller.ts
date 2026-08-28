import { Body, Controller, Get, GoneException, Inject, Param, Post } from "@nestjs/common";
import { ProcureFlowService } from "./procure-flow.service.js";

@Controller("procure-flow-processes")
export class ProcureFlowController {
  constructor(@Inject(ProcureFlowService) private readonly procureFlow: ProcureFlowService) {}

  @Post()
  create(@Body() _body: { message: string; domainAccount?: string }) {
    return this.gone();
  }

  @Get()
  list() {
    return this.gone();
  }

  @Get(":id")
  get(@Param("id") _id: string) {
    return this.gone();
  }

  @Post(":id/confirm")
  confirm(@Param("id") _id: string, @Body() _body: { confirmedBy?: string }) {
    return this.gone();
  }

  @Post(":id/advance")
  advance(@Param("id") _id: string) {
    return this.gone();
  }

  private gone(): never {
    throw new GoneException(
      "Legacy /procure-flow-processes routes are disabled. Use /agent-processes with authenticated headers and the versioned process contract."
    );
  }
}
