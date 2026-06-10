import { BadRequestException, Injectable } from "@nestjs/common";
import { activateMockLlmProvider, activateMockSapSystem, getMockPlatformConfigSummary } from "./platform-config.mock.js";

@Injectable()
export class PlatformConfigService {
  getSummary() {
    return getMockPlatformConfigSummary();
  }

  activateSapSystem(systemKey: string) {
    if (!activateMockSapSystem(systemKey)) {
      throw new BadRequestException(`Unknown SAP systemKey: ${systemKey}`);
    }
    return this.getSummary();
  }

  activateLlmProvider(providerKey: string, input?: { modelName?: string }) {
    if (!activateMockLlmProvider(providerKey, input?.modelName)) {
      throw new BadRequestException(`Unknown LLM providerKey: ${providerKey}`);
    }
    return this.getSummary();
  }

  testConnections() {
    const summary = this.getSummary();
    const checkedAt = new Date().toISOString();

    return {
      mockMode: summary.mockMode,
      sapSystem: {
        systemKey: summary.sapSystem.systemKey,
        displayName: summary.sapSystem.displayName,
        status: summary.sapSystem.lastHealthCheckStatus,
        checkedAt,
        endpoint: `${summary.sapSystem.baseUrl ?? ""}${summary.sapSystem.soapRfcPath}`,
        client: summary.sapSystem.client,
        writeEnabled: summary.sapSystem.writeEnabled,
        paymentExecutionEnabled: summary.sapSystem.paymentExecutionEnabled,
        message: "Mock SAP system summary is reachable. No real SAP credential was used."
      },
      llmProvider: {
        llmProviderKey: summary.llmProvider.llmProviderKey,
        displayName: summary.llmProvider.displayName,
        status: summary.llmProvider.lastHealthCheckStatus,
        checkedAt,
        providerType: summary.llmProvider.providerType,
        baseUrl: summary.llmProvider.baseUrl,
        modelName: summary.llmProvider.modelName,
        message: "Mock LLM provider summary is reachable. No raw API key was used."
      }
    };
  }
}
