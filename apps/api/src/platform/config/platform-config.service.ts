import { BadRequestException, Inject, Injectable, Optional, type OnModuleInit } from "@nestjs/common";
import { platformConfigSummarySchema, type LlmProviderConfigSummary, type SapSystemConfigSummary } from "@sap-agents/shared";
import {
  createSapExecutorFromSystem,
  getSapCredentialEnvKeys,
  isRealSapCredentialReference,
  isRealSapEndpointConfigured
} from "../../sap/sap-executor.factory.js";
import {
  activateMockLlmProvider,
  activateMockSapSystem,
  getMockPlatformConfigSummary,
  setMockPlatformConfigSummary,
  updateMockLlmProvider,
  updateMockSapSystem
} from "./platform-config.mock.js";
import { InMemoryPlatformConfigStore } from "./in-memory-platform-config.store.js";
import { PLATFORM_CONFIG_STORE } from "./platform-config-store.provider.js";
import type { PlatformConfigStore } from "./platform-config.store.js";

@Injectable()
export class PlatformConfigService implements OnModuleInit {
  constructor(
    @Optional()
    @Inject(PLATFORM_CONFIG_STORE)
    private readonly store: PlatformConfigStore = new InMemoryPlatformConfigStore()
  ) {}

  async onModuleInit() {
    const persisted = await this.store.load();
    if (persisted) {
      setMockPlatformConfigSummary(persisted);
      return;
    }
    await this.store.save(this.getSummary());
  }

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

  updateSapSystem(systemKey: string, patch: Partial<SapSystemConfigSummary>) {
    if (!updateMockSapSystem(systemKey, patch)) {
      throw new BadRequestException(`Unknown SAP systemKey: ${systemKey}`);
    }
    return this.getSummary();
  }

  updateLlmProvider(providerKey: string, patch: Partial<LlmProviderConfigSummary>) {
    if (!updateMockLlmProvider(providerKey, patch)) {
      throw new BadRequestException(`Unknown LLM providerKey: ${providerKey}`);
    }
    return this.getSummary();
  }

  activateSapSystemPersisted(systemKey: string) {
    return this.persistMutation(() => this.activateSapSystem(systemKey));
  }

  activateLlmProviderPersisted(providerKey: string, input?: { modelName?: string }) {
    return this.persistMutation(() => this.activateLlmProvider(providerKey, input));
  }

  updateSapSystemPersisted(systemKey: string, patch: Partial<SapSystemConfigSummary>) {
    return this.persistMutation(() => this.updateSapSystem(systemKey, patch));
  }

  updateLlmProviderPersisted(providerKey: string, patch: Partial<LlmProviderConfigSummary>) {
    return this.persistMutation(() => this.updateLlmProvider(providerKey, patch));
  }

  testConnections() {
    const summary = this.getSummary();
    const checkedAt = new Date().toISOString();
    const sapExecutor = createSapExecutorFromSystem(summary.sapSystem);
    const credentialEnvKeys = getSapCredentialEnvKeys(summary.sapSystem.credentialRef);
    const sapExecutionMode = summary.sapSystem.useMockTools ? "mock" : sapExecutor ? "real-ready" : "real-missing-executor";
    const sapMessage = summary.sapSystem.useMockTools
      ? "Mock SAP system summary is reachable. Real SAP executor is not required in mock mode."
      : sapExecutor
        ? "Real SAP executor is configured for the active SAP system. No business Tool was executed by this check."
        : "Active SAP system is in real mode, but the SAP executor is not ready. Check base URL and credential reference.";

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
        executorReady: Boolean(sapExecutor),
        executionMode: sapExecutionMode,
        credentialEnvKeys,
        message: sapMessage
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

  getSapReadPreflight(toolName = "query_payment_status") {
    const summary = this.getSummary();
    const sapSystem = summary.sapSystem;
    const credentialEnvKeys = getSapCredentialEnvKeys(sapSystem.credentialRef);
    const hasUsername = Boolean(process.env[credentialEnvKeys.usernameKey]);
    const hasPassword = Boolean(process.env[credentialEnvKeys.passwordKey]);
    const sapExecutor = createSapExecutorFromSystem(sapSystem);
    const endpoint = `${sapSystem.baseUrl ?? ""}${sapSystem.soapRfcPath}`;
    const endpointConfigured = isRealSapEndpointConfigured(sapSystem);
    const credentialReferenceConfigured = isRealSapCredentialReference(sapSystem.credentialRef);
    const executionMode = sapSystem.useMockTools ? "mock" : sapExecutor ? "real-ready" : "real-missing-executor";
    const checks = [
      {
        key: "mockDisabled",
        label: "Mock Tools 已关闭",
        passed: !sapSystem.useMockTools,
        message: sapSystem.useMockTools ? "当前仍是 mock 模式，真实 SAP 只读 Tool 不会被调用。" : "当前 SAP 环境允许进入真实只读预检。"
      },
      {
        key: "endpointConfigured",
        label: "SAP endpoint / Client 已配置",
        passed: endpointConfigured,
        message: endpointConfigured
          ? `目标 ${sapSystem.systemKey} / Client ${sapSystem.client}`
          : "请维护真实 SAP Base URL、SOAP/RFC 路径和 Client；示例地址不计为已配置。"
      },
      {
        key: "credentialReferenceConfigured",
        label: "凭证引用已配置",
        passed: credentialReferenceConfigured,
        message: credentialReferenceConfigured ? `使用凭证引用 ${sapSystem.credentialRef}` : "请配置真实 SAP credentialRef；mock-secret 不计为已配置。"
      },
      {
        key: "credentialEnvBridgeReady",
        label: "本地凭证 env bridge 就绪",
        passed: hasUsername && hasPassword,
        message:
          hasUsername && hasPassword
            ? "用户名和密码环境变量均已注入。"
            : `需要注入 ${credentialEnvKeys.usernameKey} 和 ${credentialEnvKeys.passwordKey}。`
      },
      {
        key: "executorReady",
        label: "SAP executor 可创建",
        passed: Boolean(sapExecutor),
        message: sapExecutor ? "SAP executor 已就绪；此预检没有执行任何业务 Tool。" : "SAP executor 未就绪，请检查 endpoint 和凭证引用。"
      },
      {
        key: "paymentExecutionDisabled",
        label: "真实付款执行关闭",
        passed: !sapSystem.paymentExecutionEnabled,
        message: sapSystem.paymentExecutionEnabled ? "MVP 不允许真实付款执行，请关闭该开关。" : "付款边界符合 proposal/status 范围。"
      }
    ];

    return {
      ready: checks.every((check) => check.passed),
      toolName,
      intent: "read-only",
      executionMode,
      systemKey: sapSystem.systemKey,
      displayName: sapSystem.displayName,
      endpoint,
      client: sapSystem.client,
      credentialRef: sapSystem.credentialRef,
      credentialEnvKeys,
      checks,
      nextAction: checks.every((check) => check.passed)
        ? "可以从低风险只读 Tool smoke 开始验证真实 SAP 连接。"
        : "先补齐未通过项，再运行真实 SAP 只读 Tool smoke。"
    };
  }

  private async persistMutation(mutate: () => ReturnType<PlatformConfigService["getSummary"]>) {
    const before = platformConfigSummarySchema.parse(this.getSummary());
    try {
      const next = platformConfigSummarySchema.parse(mutate());
      await this.store.save(next);
      setMockPlatformConfigSummary(next);
      return next;
    } catch (error) {
      setMockPlatformConfigSummary(before);
      throw error;
    }
  }
}
