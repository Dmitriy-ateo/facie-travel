import { redirect } from "next/navigation";

export default async function ShortJoinRedirectPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  redirect(`/join/${encodeURIComponent(code)}`);
}
