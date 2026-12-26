import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isValidSlug } from "@/features/onboarding/slug";
import { PublicBusinessPage } from "@/features/public-business/public-business-page";

export const metadata: Metadata = {
  title: "Negocio | Nuari",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function BusinessPage({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  if (!isValidSlug(slug)) notFound();
  return <PublicBusinessPage slug={slug} />;
}
