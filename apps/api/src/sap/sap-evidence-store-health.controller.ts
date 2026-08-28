import { Controller, Get, Headers, Inject } from "@nestjs/common";
import { assertAdminRole } from "../platform/auth/role-policy.js";
import { SapEvidenceStoreHealthService } from "./sap-evidence-store-health.service.js";

@Controller("sap-evidence-store-health")
export class SapEvidenceStoreHealthController {
  constructor(@Inject(SapEvidenceStoreHealthService) private readonly health: SapEvidenceStoreHealthService) {}

  @Get()
  get(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.health.get();
  }
}
