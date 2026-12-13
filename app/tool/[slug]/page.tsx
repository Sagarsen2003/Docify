import { notFound } from "next/navigation";
import { tools } from "@/lib/tools";
import Workspace from "@/components/Workspace";

type Props = { params: Promise<{ slug: string }> };
export const generateStaticParams = () => tools.map(({ slug }) => ({ slug }));
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return { title: tools.find((t) => t.slug === slug)?.title };
}
export default async function ToolPage({ params }: Props) {
  const { slug } = await params;
  const tool = tools.find((t) => t.slug === slug);
  if (!tool) notFound();
  return <Workspace key={slug} tool={tool} />;
}
