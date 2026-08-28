import { Body, Controller, Get, Headers, Inject, Param, Post } from "@nestjs/common";
import type { AgentKey } from "@sap-agents/shared";
import { assertAdminRole } from "../platform/auth/role-policy.js";
import { SapToolSmokeService } from "./sap-tool-smoke.service.js";

type SapToolSmokeRequest = {
  agentKey: AgentKey;
  toolName: string;
  input?: Record<string, unknown>;
};

@Controller("sap-tool-smoke")
export class SapToolSmokeController {
  constructor(@Inject(SapToolSmokeService) private readonly sapToolSmokeService: SapToolSmokeService) {}

  @Get("options")
  async listSmokeOptions(@Headers("x-sap-agent-role") role: string | undefined) {
    assertAdminRole(role);
    return this.sapToolSmokeService.listOptions();
  }

  @Get()
  async listSmokeHistory(@Headers("x-sap-agent-role") role: string | undefined) {
    assertAdminRole(role);
    return this.sapToolSmokeService.listHistory();
  }

  @Get(":evidenceId")
  async getSmokeEvidence(@Headers("x-sap-agent-role") role: string | undefined, @Param("evidenceId") evidenceId: string) {
    assertAdminRole(role);
    return this.sapToolSmokeService.getEvidence(evidenceId);
  }

  @Post()
  async runSmoke(
    @Headers("x-sap-agent-role") role: string | undefined,
    @Headers("x-sap-agent-account") account: string | undefined,
    @Body() body: SapToolSmokeRequest
  ) {
    assertAdminRole(role);
    return this.sapToolSmokeService.run({ ...body, actor: account });
  }
}
