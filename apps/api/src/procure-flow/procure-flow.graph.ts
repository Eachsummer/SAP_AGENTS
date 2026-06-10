import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { advanceProcureFlowProcess } from "./procure-flow.state-machine.js";

export type ProcureFlowGraphEvent = {
  type: "USER_MESSAGE";
  message?: string;
};

const ProcureFlowGraphAnnotation = Annotation.Root({
  process: Annotation<ProcureFlowProcess>,
  event: Annotation<ProcureFlowGraphEvent>
});

export class ProcureFlowAgentGraph {
  private readonly graph = new StateGraph(ProcureFlowGraphAnnotation)
    .addNode("collectInput", async (state) => ({
      process: advanceProcureFlowProcess(state.process, state.event)
    }))
    .addNode("checkReadiness", async (state) => state)
    .addNode("waitUser", async (state) => state)
    .addNode("runTool", async (state) => state)
    .addNode("observeResult", async (state) => state)
    .addEdge(START, "collectInput")
    .addEdge("collectInput", "checkReadiness")
    .addEdge("checkReadiness", "waitUser")
    .addEdge("waitUser", "runTool")
    .addEdge("runTool", "observeResult")
    .addEdge("observeResult", END)
    .compile();

  async invoke(process: ProcureFlowProcess, event: ProcureFlowGraphEvent): Promise<ProcureFlowProcess> {
    const result = await this.graph.invoke({ process, event });
    return result.process;
  }
}
