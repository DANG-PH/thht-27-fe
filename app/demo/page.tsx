import type { Metadata } from "next";
import { DemoView } from "@/components/DemoView";

export const metadata: Metadata = { title: "Thử demo · Chủ đề 07" };

export default function Page() {
  return <DemoView />;
}
