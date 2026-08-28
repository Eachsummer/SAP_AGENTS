import { Body, Controller, Headers, Inject, Post } from "@nestjs/common";
import type { AgentKey } from "@sap-agents/shared";
import { assertAdminRole } from "../platform/auth/role-policy.js";
import { SapWriteValidationService } from "./sap-write-validation.service.js";

type SapWriteValidationRequest = {
  agentKey: AgentKey;
  toolName: string;
  input?: Record<string, unknown>;
  acknowledgement?: string;
  comment?: string;
};

@Controller("sap-write-validation")
export class SapWriteValidationController {
  constructor(@Inject(SapWriteValidationService) private readonly sapWriteValidation: SapWriteValidationService) {}

  @Post()
  async run(
    @Headers("x-sap-agent-role") role: string | undefined,
    @Headers("x-sap-agent-account") account: string | undefined,
    @Body() body: SapWriteValidationRequest
  ) {
    assertAdminRole(role);
    return this.sapWriteValidation.run({ ...body, actor: account });
  }
}
