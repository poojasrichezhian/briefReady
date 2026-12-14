import ClientView from "@/components/ClientView";

export const metadata = {
  title: "Confirm your project scope",
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ClientView token={token} />;
}