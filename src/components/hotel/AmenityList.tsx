import {
  AirVent, BriefcaseBusiness, Bus, CarFront, ChefHat, ConciergeBell, Dumbbell, Flower2, Users, UtensilsCrossed, Waves, Wifi, Zap, Umbrella,
  type LucideIcon,
} from "lucide-react";
import { FACILITY_LABELS } from "@/lib/facilities";
import type { FacilityId } from "@/lib/types";
import { cn } from "@/lib/cn";

export const FACILITY_ICONS: Record<FacilityId, LucideIcon> = {
  wifi: Wifi,
  pool: Waves,
  gym: Dumbbell,
  parking: CarFront,
  "airport-shuttle": Bus,
  restaurant: UtensilsCrossed,
  spa: Flower2,
  "power-24h": Zap,
  "air-conditioning": AirVent,
  kitchen: ChefHat,
  workspace: BriefcaseBusiness,
  concierge: ConciergeBell,
  "beach-access": Umbrella,
  "family-rooms": Users,
};

export function AmenityList({ items, limit, variant = "inline", className }: { items: FacilityId[]; limit?: number; variant?: "inline" | "grid"; className?: string }) {
  const shown = limit ? items.slice(0, limit) : items;
  const rest = limit ? items.length - shown.length : 0;
  return (
    <ul className={cn(variant === "grid" ? "grid grid-cols-1 gap-x-8 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-3" : "flex flex-wrap gap-x-4 gap-y-1.5", className)}>
      {shown.map((f) => {
        const Icon = FACILITY_ICONS[f];
        return (
          <li key={f} className={cn("flex items-center gap-2", variant === "grid" ? "text-[0.9375rem] text-ink" : "text-[0.8125rem] text-ink-soft")}>
            <Icon size={variant === "grid" ? 18 : 15} className="shrink-0 text-bronze" aria-hidden />
            {FACILITY_LABELS[f]}
          </li>
        );
      })}
      {rest > 0 && <li className="text-[0.8125rem] text-muted">+{rest} more</li>}
    </ul>
  );
}
