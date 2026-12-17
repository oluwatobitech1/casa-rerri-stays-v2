import type { BoardType, FacilityId } from "./types";

export const FACILITY_LABELS: Record<FacilityId, string> = {
  wifi: "Free Wi-Fi",
  pool: "Swimming pool",
  gym: "Fitness centre",
  parking: "Secure parking",
  "airport-shuttle": "Airport shuttle",
  restaurant: "Restaurant",
  spa: "Spa",
  "power-24h": "24-hour power",
  "air-conditioning": "Air conditioning",
  kitchen: "Full kitchen",
  workspace: "Workspace",
  concierge: "Concierge",
  "beach-access": "Beach access",
  "family-rooms": "Family rooms",
};

export const BOARD_LABELS: Record<BoardType, string> = {
  "room-only": "Room only",
  breakfast: "Breakfast included",
  "half-board": "Half board",
  "full-board": "Full board",
  "all-inclusive": "All inclusive",
};
