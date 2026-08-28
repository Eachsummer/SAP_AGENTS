import { Controller, Get, Headers, Inject } from "@nestjs/common";
import { assertAdminRole } from "../platform/auth/role-policy.js";
import { SapPhase4ReadinessService } from "./sap-phase4-readiness.service.js";

@Controller("sap-phase4-readiness")
export class SapPhase4ReadinessController {
  constructor(@Inject(SapPhase4ReadinessService) private readonly readiness: SapPhase4ReadinessService) {}

  @Get()
  get(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.readiness.get();
  }
}
