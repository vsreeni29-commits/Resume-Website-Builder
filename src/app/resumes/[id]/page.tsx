"use client";

import { useParams } from "next/navigation";
import { BuilderScreen } from "@/components/builder/BuilderScreen";

export default function ResumeBuilderPage() {
  const params = useParams<{ id: string }>();
  return <BuilderScreen resumeId={params.id} />;
}
