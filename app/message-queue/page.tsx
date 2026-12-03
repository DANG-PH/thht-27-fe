import type { Metadata } from "next";
import { ScenarioView } from "@/components/ScenarioView";

export const metadata: Metadata = { title: "Message Queue · Chủ đề 07" };

export default function Page() {
  return <ScenarioView scenario="work" />;
}
