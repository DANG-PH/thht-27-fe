import type { Metadata } from "next";
import { EvidenceView } from "@/components/EvidenceView";

export const metadata: Metadata = { title: "Kiểm thử · Chủ đề 07" };

export default function Page() {
  return <EvidenceView />;
}
