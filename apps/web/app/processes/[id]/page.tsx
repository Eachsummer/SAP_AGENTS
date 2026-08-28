import { redirect } from "next/navigation";

export default async function ProcessDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/agents/procure-flow/processes/${id}`);
}
