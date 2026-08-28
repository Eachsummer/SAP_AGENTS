import { Inject, Injectable } from "@nestjs/common";
import { PlatformConfigService } from "../platform/config/platform-config.service.js";
import {
  createSapExecutorFromSystem,
  getSapCredentialEnvKeys,
  isRealSapCredentialReference,
  isRealSapEndpointConfigured
} from "./sap-executor.factory.js";

type SapHealthStatus = "mock" | "healthy" | "blocked" | "error";

export type SapHealthSummary = {
  status: SapHealthStatus;
  executionMode: "mock" | "real-ready" | "real-missing-executor" | "real-error";
  systemKey: string;
  displayName: string;
  endpoint: string;
  client: string;
  mockMode: boolean;
  writeEnabled: boolean;
  paymentExecutionEnabled: boolean;
  executorReady: boolean;
  pingExecuted: boolean;
  safeOperation: "not-executed" | "soap-rfc-ping";
  checkedAt: string;
  credentialBridge: {
    accountRefReady: boolean;
    secretRefReady: boolean;
  };
  checks: {
    key: string;
    label: string;
    passed: boolean;
    message: string;
  }[];
  message: string;
  nextAction: string;
};

@Injectable()
export class SapHealthService {
  constructor(@Inject(PlatformConfigService) private readonly platformConfig: PlatformConfigService) {}

  async check(): Promise<SapHealthSummary> {
    const summary = this.platformConfig.getSummary();
    const sapSystem = summary.sapSystem;
    const endpoint = `${sapSystem.baseUrl ?? ""}${sapSystem.soapRfcPath}`;
    const credentialEnvKeys = getSapCredentialEnvKeys(sapSystem.credentialRef);
    const hasUsername = Boolean(process.env[credentialEnvKeys.usernameKey]);
    const hasPassword = Boolean(process.env[credentialEnvKeys.passwordKey]);
    const executor = createSapExecutorFromSystem(sapSystem);
    const common = {
      systemKey: sapSystem.systemKey,
      displayName: sapSystem.displayName,
      endpoint,
      client: sapSystem.client,
      mockMode: sapSystem.useMockTools,
      writeEnabled: sapSystem.writeEnabled,
      paymentExecutionEnabled: sapSystem.paymentExecutionEnabled,
      executorReady: Boolean(executor),
      checkedAt: new Date().toISOString(),
      credentialBridge: {
        accountRefReady: hasUsername,
        secretRefReady: hasPassword
      }
    };

    if (sapSystem.useMockTools) {
      return {
        ...common,
        status: "mock",
        executionMode: "mock",
        pingExecuted: false,
        safeOperation: "not-executed",
        checks: buildChecks({ sapSystem, endpoint, hasUsername, hasPassword, executorReady: false }),
        message: "当前 SAP 环境仍在 mock mode；没有访问真实 SAP。",
        nextAction: "如需 Phase 4 真实验证，请在 DEV/Sandbox 配置中关闭 mock tools，并注入 credential env bridge。"
      };
    }

    if (!executor) {
      return {
        ...common,
        status: "blocked",
        executionMode: "real-missing-executor",
        pingExecuted: false,
        safeOperation: "not-executed",
        checks: buildChecks({ sapSystem, endpoint, hasUsername, hasPassword, executorReady: false }),
        message: "真实 SAP 模式已启用，但 executor 尚未就绪。",
        nextAction: "请检查 SAP endpoint/client/credentialRef，并注入 credential env bridge 后重试。"
      };
    }

    try {
      await executor.call({ functionName: "RFC_PING", payload: {}, commit: false });
      return {
        ...common,
        status: "healthy",
        executionMode: "real-ready",
        pingExecuted: true,
        safeOperation: "soap-rfc-ping",
        checks: buildChecks({ sapSystem, endpoint, hasUsername, hasPassword, executorReady: true }),
        message: "真实 SAP SOAP/RFC ping 成功；未执行任何业务 Tool 或写入动作。",
        nextAction: "可以从低风险只读 Business Tool smoke 开始验证 DEV/Sandbox 集成。"
      };
    } catch {
      return {
        ...common,
        status: "error",
        executionMode: "real-error",
        pingExecuted: true,
        safeOperation: "soap-rfc-ping",
        checks: buildChecks({ sapSystem, endpoint, hasUsername, hasPassword, executorReady: true }),
        message: "真实 SAP SOAP/RFC ping 失败；错误细节已被隐藏，避免泄露连接信息。",
        nextAction: "请让 SAP Basis 检查 endpoint、client、SICF 服务、网络、防火墙和账号权限。"
      };
    }
  }
}

function buildChecks(input: {
  sapSystem: { useMockTools: boolean; baseUrl?: string; soapRfcPath: string; client: string; credentialRef: string; paymentExecutionEnabled: boolean };
  endpoint: string;
  hasUsername: boolean;
  hasPassword: boolean;
  executorReady: boolean;
}) {
  return [
    {
      key: "mockDisabled",
      label: "Mock Tools 已关闭",
      passed: !input.sapSystem.useMockTools,
      message: input.sapSystem.useMockTools ? "当前没有访问真实 SAP。" : "当前允许进入真实 SAP 连通性检查。"
    },
    {
      key: "endpointConfigured",
      label: "SAP endpoint / Client 已配置",
      passed: isRealSapEndpointConfigured(input.sapSystem),
      message: isRealSapEndpointConfigured(input.sapSystem)
        ? `目标 endpoint ${input.endpoint}`
        : "请配置真实 DEV/Sandbox Base URL、SOAP/RFC 路径和 Client；示例地址不计为已配置。"
    },
    {
      key: "credentialReferenceConfigured",
      label: "凭证引用已配置",
      passed: isRealSapCredentialReference(input.sapSystem.credentialRef),
      message: isRealSapCredentialReference(input.sapSystem.credentialRef)
        ? `使用凭证引用 ${input.sapSystem.credentialRef}`
        : "请配置真实 credentialRef；mock-secret 不计为已配置。"
    },
    {
      key: "credentialEnvBridgeReady",
      label: "凭证 env bridge 就绪",
      passed: input.hasUsername && input.hasPassword,
      message: input.hasUsername && input.hasPassword ? "用户名和密码引用均已注入。" : "需要注入用户名和密码环境变量。"
    },
    {
      key: "executorReady",
      label: "SAP executor 可创建",
      passed: input.executorReady,
      message: input.executorReady ? "SAP executor 已就绪。" : "SAP executor 尚未就绪。"
    },
    {
      key: "paymentExecutionDisabled",
      label: "真实付款执行关闭",
      passed: !input.sapSystem.paymentExecutionEnabled,
      message: input.sapSystem.paymentExecutionEnabled ? "MVP 不允许真实付款执行。" : "付款仍限制在 proposal/status 范围。"
    }
  ];
}
