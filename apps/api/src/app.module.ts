import { Module } from "@nestjs/common";
import { AgentProcessesController } from "./platform/processes/agent-processes.controller.js";
import { AgentProcessesService } from "./platform/processes/agent-processes.service.js";
import { agentProcessStoreProvider } from "./platform/processes/agent-process-store.provider.js";
import { PlatformConfigController } from "./platform/config/platform-config.controller.js";
import { PlatformConfigService } from "./platform/config/platform-config.service.js";
import { ProcureFlowAgentService } from "./procure-flow/procure-flow.agent.js";
import { ProcureFlowController } from "./procure-flow/procure-flow.controller.js";
import { ProcureFlowService } from "./procure-flow/procure-flow.service.js";

@Module({
  controllers: [AgentProcessesController, PlatformConfigController, ProcureFlowController],
  providers: [AgentProcessesService, PlatformConfigService, agentProcessStoreProvider, ProcureFlowAgentService, ProcureFlowService]
})
export class AppModule {}
