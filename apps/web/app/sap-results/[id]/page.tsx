import SapResultClient from "./sap-result-client";

export default async function SapResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SapResultClient id={id} />;
}
