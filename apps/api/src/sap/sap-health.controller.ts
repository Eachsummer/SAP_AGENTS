import { Controller, Get, Headers, Inject } from "@nestjs/common";
import { assertAdminRole } from "../platform/auth/role-policy.js";
import { SapHealthService } from "./sap-health.service.js";

@Controller("sap-health")
export class SapHealthController {
  constructor(@Inject(SapHealthService) private readonly sapHealth: SapHealthService) {}

  @Get()
  getHealth(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.sapHealth.check();
  }
}
