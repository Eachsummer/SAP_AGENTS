import { ProcureFlowWorkbenchClient } from "../../procure-flow-workbench-client";

export default async function ProcureFlowProcessPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProcureFlowWorkbenchClient initialProcessId={id} />;
}
