import type { Metadata } from "next";
import { ScenarioView } from "@/components/ScenarioView";

export const metadata: Metadata = { title: "Publish/Subscribe · Chủ đề 07" };

export default function Page() {
  return <ScenarioView scenario="pubsub" />;
}
