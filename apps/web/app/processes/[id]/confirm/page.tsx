import ConfirmClient from "./confirm-client";

export default async function ConfirmPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ConfirmClient id={id} />;
}
