import { Controller, Get, Header, Headers, Inject } from "@nestjs/common";
import { assertAdminRole } from "../platform/auth/role-policy.js";
import { SapPhase4HandoffReportService } from "./sap-phase4-handoff-report.service.js";

@Controller("sap-phase4-handoff-report")
export class SapPhase4HandoffReportController {
  constructor(@Inject(SapPhase4HandoffReportService) private readonly report: SapPhase4HandoffReportService) {}

  @Get()
  get(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.report.get();
  }

  @Get("markdown")
  @Header("content-type", "text/markdown; charset=utf-8")
  getMarkdown(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.report.getMarkdown();
  }
}
