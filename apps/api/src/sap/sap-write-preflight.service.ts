import { Inject, Injectable } from "@nestjs/common";
import { PlatformConfigService } from "../platform/config/platform-config.service.js";
import { createSapExecutorFromSystem } from "./sap-executor.factory.js";
import { getSapToolMapping } from "./sap-tool-mapping.js";
import { sapBusinessTools } from "./sap-tools.registry.js";

type WriteToolPreflight = {
  toolName: string;
  stage: string;
  riskLevel: string;
  defaultExecution: string;
  intent: "write";
  commitRequired: boolean;
  requiresHumanConfirmation: boolean;
  directPaymentExecutionAllowed: boolean;
  readyForRealWrite: boolean;
  blockers: string[];
};

@Injectable()
export class SapWritePreflightService {
  constructor(@Inject(PlatformConfigService) private readonly platformConfig: PlatformConfigService) {}

  list() {
    const summary = this.platformConfig.getSummary();
    const sapSystem = summary.sapSystem;
    const executorReady = Boolean(createSapExecutorFromSystem(sapSystem));
    const executionMode = sapSystem.useMockTools
      ? "mock"
      : sapSystem.writeEnabled && executorReady && sapSystem.environment !== "production"
        ? "real-write-ready"
        : "real-write-blocked";
    const writeTools = sapBusinessTools
      .map((tool): WriteToolPreflight | null => {
        const mapping = getSapToolMapping(tool.name);
        if (mapping.intent !== "write") return null;
        const blockers = buildBlockers({
          environment: sapSystem.environment,
          useMockTools: sapSystem.useMockTools,
          writeEnabled: sapSystem.writeEnabled,
          executorReady,
          functionAllowed: isAllowed(sapSystem.allowedBapis, mapping.functionName)
        });

        return {
          toolName: tool.name,
          stage: tool.stage,
          riskLevel: tool.riskLevel,
          defaultExecution: tool.defaultExecution,
          intent: "write",
          commitRequired: mapping.commit,
          requiresHumanConfirmation: tool.defaultExecution === "confirm" || tool.riskLevel === "high",
          directPaymentExecutionAllowed: mapping.allowsDirectPaymentExecution,
          readyForRealWrite: blockers.length === 0,
          blockers
        };
      })
      .filter((tool): tool is WriteToolPreflight => Boolean(tool));

    return {
      systemKey: sapSystem.systemKey,
      displayName: sapSystem.displayName,
      environment: sapSystem.environment,
      client: sapSystem.client,
      executionMode,
      executorReady,
      writeEnabled: sapSystem.writeEnabled,
      paymentExecutionEnabled: sapSystem.paymentExecutionEnabled,
      writeValidationReady: writeTools.some((tool) => tool.readyForRealWrite),
      tools: writeTools
    };
  }
}

function buildBlockers(input: {
  environment: string;
  useMockTools: boolean;
  writeEnabled: boolean;
  executorReady: boolean;
  functionAllowed: boolean;
}) {
  const blockers: string[] = [];
  if (input.environment === "production") blockers.push("Production SAP write validation is disabled in the MVP.");
  if (input.useMockTools) blockers.push("Active SAP system is still in mock mode.");
  if (!input.writeEnabled) blockers.push("SAP write execution is disabled for the active system.");
  if (!input.executorReady) blockers.push("SAP executor is not ready for the active system.");
  if (!input.functionAllowed) blockers.push("Mapped business capability is not in the active system allowlist.");
  return blockers;
}

function isAllowed(allowedBapis: string[] | undefined, functionName: string) {
  return Boolean(allowedBapis?.some((item) => item.toUpperCase() === functionName.toUpperCase()));
}
