import { Injectable } from "@nestjs/common";
import type {
  LlmProviderConfigSummary,
  ProcureFlowProcess,
  SapActionResult,
  SapBusinessTool,
  SapSystemConfigSummary,
  ToolContext
} from "@sap-agents/shared";
import {
  advanceProcureFlowProcess,
  createInitialProcess,
  getExpectedProcureFlowTool,
  procureFlowStageRequiresConfirmation
} from "./procure-flow.state-machine.js";
import { getSapBusinessTool } from "../sap/sap-tools.registry.js";
import { getMockPlatformConfigSummary } from "../platform/config/platform-config.mock.js";
import { createSapExecutorFromSystem } from "../sap/sap-executor.factory.js";

type StartInput = {
  domainAccount: string;
  message: string;
  currentStage?: ProcureFlowProcess["currentStage"];
};

export class ProcureFlowPreExecutionError extends Error {
  override readonly name = "ProcureFlowPreExecutionError";
}

@Injectable()
export class ProcureFlowAgentService {
  start(input: StartInput): ProcureFlowProcess {
    const process = createInitialProcess({
      processId: createProcureFlowProcessId(),
      domainAccount: input.domainAccount,
      message: input.message,
      currentStage: input.currentStage
    });
    const platformConfig = getMockPlatformConfigSummary();
    return {
      ...process,
      context: {
        ...process.context,
        mockMode: platformConfig.mockMode,
        sapSystem: platformConfig.sapSystem,
        llmProvider: platformConfig.llmProvider
      }
    };
  }

  async startWithGraph(input: StartInput): Promise<ProcureFlowProcess> {
    return this.start(input);
  }

  async runSelectedTool(
    process: ProcureFlowProcess,
    resolveTool: ToolResolver = getSapBusinessTool
  ): Promise<ProcureFlowProcess> {
    const stage = process.stages[process.currentStage];
    if (process.currentStatus !== "Running") return process;
    if (stage?.status !== "Running") {
      throw new ProcureFlowPreExecutionError(
        `ProcureFlow ${process.currentStage} process and stage Running status do not match`
      );
    }
    if (!stage.selectedTool || stage.validation?.ready !== true || stage.missingFields.length > 0) {
      throw new ProcureFlowPreExecutionError(
        `ProcureFlow ${process.currentStage} Running stage is not ready for Tool execution`
      );
    }
    const expectedExecutionKey = `${process.id}:${stage.stage}:${stage.inputVersion}`;
    if (stage.executionKey !== expectedExecutionKey) {
      throw new ProcureFlowPreExecutionError(
        `ProcureFlow ${process.currentStage} executionKey must equal ${expectedExecutionKey}`
      );
    }
    if (
      procureFlowStageRequiresConfirmation(process.currentStage) &&
      stage.confirmedInputVersion !== stage.inputVersion
    ) {
      throw new ProcureFlowPreExecutionError(
        `ProcureFlow ${process.currentStage} confirmation does not match the current input version`
      );
    }
    const expectedTool = getExpectedProcureFlowTool(process.currentStage);
    const tool = resolveTool(stage.selectedTool);
    if (!tool) {
      throw new ProcureFlowPreExecutionError(`ProcureFlow Tool ${stage.selectedTool} is not registered`);
    }
    if (
      stage.selectedTool !== expectedTool ||
      tool.name !== expectedTool ||
      tool.agentKey !== process.agentKey ||
      tool.stage !== process.currentStage
    ) {
      throw new ProcureFlowPreExecutionError(
        `ProcureFlow Tool ${tool.name} does not match ${process.agentKey}.${process.currentStage}.${expectedTool}`
      );
    }

    const result = await tool.execute(stage.input, buildToolContext(process));

    return advanceProcureFlowProcess(process, {
      type: "SAP_RESULT",
      success: result.success,
      documentNumber: result.documentNumber,
      result
    });
  }
}

type ToolResolver = (
  name: string
) => SapBusinessTool<Record<string, unknown>, SapActionResult> | undefined;

function createProcureFlowProcessId() {
  return `PF-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

function buildToolContext(process: ProcureFlowProcess): ToolContext {
  const sapSystem = readSapSystem(process.context.sapSystem);
  const llmProvider = readLlmProvider(process.context.llmProvider);
  if (!sapSystem || !llmProvider) {
    throw new ProcureFlowPreExecutionError(
      `ProcureFlow ${process.id} has no creation-time runtime target snapshot`
    );
  }

  return {
    processId: process.id,
    domainAccount: process.requester.domainAccount,
    sapUser: process.requester.sapUser,
    sapSystemId: sapSystem.systemKey,
    sapClient: sapSystem.client,
    sapSystem,
    llmProvider,
    mockMode:
      typeof process.context.mockMode === "boolean"
        ? process.context.mockMode
        : sapSystem.useMockTools,
    writeEnabled: sapSystem.writeEnabled,
    paymentExecutionEnabled: sapSystem.paymentExecutionEnabled,
    sapExecutor: createSapExecutorFromSystem(sapSystem)
  };
}

function readSapSystem(value: unknown): SapSystemConfigSummary | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as Partial<SapSystemConfigSummary>;
  if (!candidate.systemKey || !candidate.client || !candidate.credentialRef) return undefined;
  return candidate as SapSystemConfigSummary;
}

function readLlmProvider(value: unknown): LlmProviderConfigSummary | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as Partial<LlmProviderConfigSummary>;
  if (!candidate.llmProviderKey || !candidate.modelName || !candidate.apiKeyRef) return undefined;
  return candidate as LlmProviderConfigSummary;
}
