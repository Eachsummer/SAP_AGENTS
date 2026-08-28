import { Module } from "@nestjs/common";
import { AgentProcessesController } from "./platform/processes/agent-processes.controller.js";
import { AgentProcessesService } from "./platform/processes/agent-processes.service.js";
import { agentProcessStoreProvider } from "./platform/processes/agent-process-store.provider.js";
import { PlatformConfigController } from "./platform/config/platform-config.controller.js";
import { PlatformConfigService } from "./platform/config/platform-config.service.js";
import { platformConfigStoreProvider } from "./platform/config/platform-config-store.provider.js";
import { PlatformCapabilitiesController } from "./platform/capabilities/platform-capabilities.controller.js";
import { PlatformCapabilitiesService } from "./platform/capabilities/platform-capabilities.service.js";
import { PlatformAuthController } from "./platform/auth/platform-auth.controller.js";
import { PlatformAuthService } from "./platform/auth/platform-auth.service.js";
import { LlmChatController } from "./platform/llm/llm-chat.controller.js";
import { LlmChatService } from "./platform/llm/llm-chat.service.js";
import { ProcureFlowAgentService } from "./procure-flow/procure-flow.agent.js";
import { ProcureFlowController } from "./procure-flow/procure-flow.controller.js";
import { ProcureFlowService } from "./procure-flow/procure-flow.service.js";
import { SapToolSmokeController } from "./sap/sap-tool-smoke.controller.js";
import { sapToolSmokeEvidenceStoreProvider } from "./sap/sap-tool-smoke-evidence-store.provider.js";
import { SapToolSmokeService } from "./sap/sap-tool-smoke.service.js";
import { SapHealthController } from "./sap/sap-health.controller.js";
import { SapHealthService } from "./sap/sap-health.service.js";
import { SapPhase4ReadinessController } from "./sap/sap-phase4-readiness.controller.js";
import { SapPhase4ReadinessService } from "./sap/sap-phase4-readiness.service.js";
import { SapPhase4EvidenceImportController } from "./sap/sap-phase4-evidence-import.controller.js";
import { SapPhase4EvidenceImportService } from "./sap/sap-phase4-evidence-import.service.js";
import { SapPhase4HandoffReportController } from "./sap/sap-phase4-handoff-report.controller.js";
import { SapPhase4HandoffReportService } from "./sap/sap-phase4-handoff-report.service.js";
import { SapToolIoTestController } from "./sap/sap-tool-io-test.controller.js";
import { SapToolIoTestService } from "./sap/sap-tool-io-test.service.js";
import { SapWritePreflightController } from "./sap/sap-write-preflight.controller.js";
import { SapWritePreflightService } from "./sap/sap-write-preflight.service.js";
import { SapWriteValidationController } from "./sap/sap-write-validation.controller.js";
import { SapWriteValidationService } from "./sap/sap-write-validation.service.js";
import { SapEvidenceStoreHealthController } from "./sap/sap-evidence-store-health.controller.js";
import { SapEvidenceStoreHealthService } from "./sap/sap-evidence-store-health.service.js";

@Module({
  controllers: [
    AgentProcessesController,
    PlatformAuthController,
    PlatformCapabilitiesController,
    PlatformConfigController,
    LlmChatController,
    ProcureFlowController,
    SapEvidenceStoreHealthController,
    SapHealthController,
    SapPhase4EvidenceImportController,
    SapPhase4HandoffReportController,
    SapPhase4ReadinessController,
    SapToolIoTestController,
    SapWritePreflightController,
    SapWriteValidationController,
    SapToolSmokeController
  ],
  providers: [
    AgentProcessesService,
    PlatformAuthService,
    PlatformCapabilitiesService,
    PlatformConfigService,
    platformConfigStoreProvider,
    LlmChatService,
    SapEvidenceStoreHealthService,
    SapHealthService,
    SapPhase4EvidenceImportService,
    SapPhase4HandoffReportService,
    SapPhase4ReadinessService,
    SapToolIoTestService,
    SapWritePreflightService,
    SapWriteValidationService,
    agentProcessStoreProvider,
    ProcureFlowAgentService,
    ProcureFlowService,
    sapToolSmokeEvidenceStoreProvider,
    SapToolSmokeService
  ]
})
export class AppModule {}
