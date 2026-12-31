import {editorFor} from "@/lib/hoodie";
import Designer from "../designer";
import { notFound } from "next/navigation";
import { products } from "@/lib/server";
import "../custom.css";

type Props = { params: Promise<{ slug: string }> };

export const metadata = {
  title: "Custom Fleece",
  description: "Customize fleece colors and artwork.",
  robots: { index: false, follow: false },
};

export default async function CustomProduct({ params }: Props) {
  const { slug } = await params;
  const product=(await products()).find((item) => item.slug === slug);
  if (!product) notFound();
  return <Designer kind={editorFor(slug,product.category)} slug={slug}/>;
}
