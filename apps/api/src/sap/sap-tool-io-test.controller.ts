import { Body, Controller, Get, Headers, Inject, Post } from "@nestjs/common";
import type { AgentKey } from "@sap-agents/shared";
import { assertAdminRole } from "../platform/auth/role-policy.js";
import { SapToolIoTestService } from "./sap-tool-io-test.service.js";

type SapToolIoTestRequest = {
  agentKey: AgentKey;
  toolName: string;
  input?: Record<string, unknown>;
};

@Controller("sap-tool-io-test")
export class SapToolIoTestController {
  constructor(@Inject(SapToolIoTestService) private readonly sapToolIoTest: SapToolIoTestService) {}

  @Get("options")
  listOptions(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.sapToolIoTest.listOptions();
  }

  @Post()
  run(
    @Headers("x-sap-agent-role") role: string | undefined,
    @Headers("x-sap-agent-account") account: string | undefined,
    @Body() body: SapToolIoTestRequest
  ) {
    assertAdminRole(role);
    return this.sapToolIoTest.run({ ...body, actor: account });
  }
}
