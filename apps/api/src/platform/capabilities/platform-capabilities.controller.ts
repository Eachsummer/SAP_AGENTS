import { Controller, Get, Headers, Inject } from "@nestjs/common";
import { assertAdminRole } from "../auth/role-policy.js";
import { PlatformCapabilitiesService } from "./platform-capabilities.service.js";

@Controller("platform-capabilities")
export class PlatformCapabilitiesController {
  constructor(@Inject(PlatformCapabilitiesService) private readonly capabilities: PlatformCapabilitiesService) {}

  @Get()
  getSummary(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.capabilities.getSummary();
  }

  @Get("skills")
  getSkills(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.capabilities.getSkills();
  }

  @Get("mcp")
  getMcp(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.capabilities.getMcp();
  }

  @Get("memory-policy")
  getMemoryPolicy(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.capabilities.getMemoryPolicy();
  }
}
