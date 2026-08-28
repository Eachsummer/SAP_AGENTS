import { Controller, Get, Headers, Inject } from "@nestjs/common";
import { assertAdminRole } from "../platform/auth/role-policy.js";
import { SapWritePreflightService } from "./sap-write-preflight.service.js";

@Controller("sap-write-preflight")
export class SapWritePreflightController {
  constructor(@Inject(SapWritePreflightService) private readonly sapWritePreflight: SapWritePreflightService) {}

  @Get()
  list(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.sapWritePreflight.list();
  }
}
