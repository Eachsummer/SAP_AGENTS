import { Body, Controller, Get, Inject, Param, Post } from "@nestjs/common";
import { PlatformConfigService } from "./platform-config.service.js";

@Controller("platform-config")
export class PlatformConfigController {
  constructor(@Inject(PlatformConfigService) private readonly config: PlatformConfigService) {}

  @Get()
  getSummary() {
    return this.config.getSummary();
  }

  @Post("test-connections")
  testConnections() {
    return this.config.testConnections();
  }

  @Post("sap-systems/:systemKey/activate")
  activateSapSystem(@Param("systemKey") systemKey: string) {
    return this.config.activateSapSystem(systemKey);
  }

  @Post("llm-providers/:providerKey/activate")
  activateLlmProvider(@Param("providerKey") providerKey: string, @Body() body: { modelName?: string } = {}) {
    return this.config.activateLlmProvider(providerKey, body);
  }
}
