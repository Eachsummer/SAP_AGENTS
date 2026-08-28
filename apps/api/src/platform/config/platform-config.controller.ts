import { Body, Controller, Get, Headers, Inject, Param, Patch, Post, Query } from "@nestjs/common";
import type { LlmProviderConfigSummary, SapSystemConfigSummary } from "@sap-agents/shared";
import { assertAdminRole } from "../auth/role-policy.js";
import { PlatformConfigService } from "./platform-config.service.js";

@Controller("platform-config")
export class PlatformConfigController {
  constructor(@Inject(PlatformConfigService) private readonly config: PlatformConfigService) {}

  @Get()
  getSummary(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.config.getSummary();
  }

  @Post("test-connections")
  testConnections(@Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.config.testConnections();
  }

  @Get("sap-read-preflight")
  getSapReadPreflight(@Headers("x-sap-agent-role") role?: string, @Query("toolName") toolName?: string) {
    assertAdminRole(role);
    return this.config.getSapReadPreflight(toolName);
  }

  @Post("sap-systems/:systemKey/activate")
  activateSapSystem(@Param("systemKey") systemKey: string, @Headers("x-sap-agent-role") role?: string) {
    assertAdminRole(role);
    return this.config.activateSapSystemPersisted(systemKey);
  }

  @Patch("sap-systems/:systemKey")
  updateSapSystem(
    @Param("systemKey") systemKey: string,
    @Headers("x-sap-agent-role") role?: string,
    @Body() body: Partial<SapSystemConfigSummary> = {}
  ) {
    assertAdminRole(role);
    return this.config.updateSapSystemPersisted(systemKey, body);
  }

  @Post("llm-providers/:providerKey/activate")
  activateLlmProvider(
    @Param("providerKey") providerKey: string,
    @Headers("x-sap-agent-role") role?: string,
    @Body() body: { modelName?: string } = {}
  ) {
    assertAdminRole(role);
    return this.config.activateLlmProviderPersisted(providerKey, body);
  }

  @Patch("llm-providers/:providerKey")
  updateLlmProvider(
    @Param("providerKey") providerKey: string,
    @Headers("x-sap-agent-role") role?: string,
    @Body() body: Partial<LlmProviderConfigSummary> = {}
  ) {
    assertAdminRole(role);
    return this.config.updateLlmProviderPersisted(providerKey, body);
  }
}
