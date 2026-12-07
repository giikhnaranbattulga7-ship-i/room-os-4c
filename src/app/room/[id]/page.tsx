import Dashboard from "@/components/Dashboard";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Dashboard roomId={id.toUpperCase().replace(/[^A-Z0-9]/g, "")} />;
}
