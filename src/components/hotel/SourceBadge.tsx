import { Badge } from "@/components/ui/Badge";
import type { InventorySource } from "@/lib/types";

const LABELS: Record<InventorySource, { label: string; tone: "bronze" | "neutral" }> = {
  "casa-rerri": { label: "Casa Rerri residence", tone: "bronze" },
  partner: { label: "Partner hotel", tone: "neutral" },
  supplier: { label: "International partner rate", tone: "neutral" },
};

/** Which inventory a stay comes from, plus a demonstration marker where relevant. */
export function SourceBadge({ source, isDemo, className }: { source: InventorySource; isDemo?: boolean; className?: string }) {
  const s = LABELS[source];
  return (
    <span className={`inline-flex flex-wrap gap-1.5 ${className ?? ""}`}>
      <Badge tone={s.tone}>{s.label}</Badge>
      {isDemo && <Badge tone="warning">Demonstration</Badge>}
    </span>
  );
}
