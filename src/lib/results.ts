import type { SearchFilters, SearchResult, SortKey } from "./types";

export const EMPTY_FILTERS: SearchFilters = { stars: [], facilities: [], areas: [], types: [], boards: [], freeCancellation: false };

export function applyFilters(results: SearchResult[], f: SearchFilters): SearchResult[] {
  return results.filter(({ hotel, from, boards, hasFreeCancellation }) => {
    if (f.priceMin !== undefined && from.total < f.priceMin) return false;
    if (f.priceMax !== undefined && from.total > f.priceMax) return false;
    if (f.stars.length && !f.stars.includes(hotel.stars)) return false;
    if (f.minGuestRating && (hotel.guestRating?.score ?? 0) < f.minGuestRating) return false;
    if (f.facilities.some((x) => !hotel.facilities.includes(x))) return false;
    if (f.areas.length && !f.areas.includes(hotel.area)) return false;
    if (f.types.length && !f.types.includes(hotel.type)) return false;
    if (f.boards.length && !boards.some((b) => f.boards.includes(b))) return false;
    if (f.freeCancellation && !hasFreeCancellation) return false;
    return true;
  });
}

export function sortResults(results: SearchResult[], key: SortKey): SearchResult[] {
  const list = [...results];
  switch (key) {
    case "price-asc":
      return list.sort((a, b) => a.from.total - b.from.total);
    case "price-desc":
      return list.sort((a, b) => b.from.total - a.from.total);
    case "rating":
      return list.sort((a, b) => (b.hotel.guestRating?.score ?? 0) - (a.hotel.guestRating?.score ?? 0));
    default:
      // Recommended: Casa Rerri's own inventory first, then partners, then suppliers; then rating.
      const rank = (r: SearchResult) => (r.hotel.inventory === "casa-rerri" ? 2 : r.hotel.inventory === "partner" ? 1 : 0);
      return list.sort((a, b) => rank(b) - rank(a) || (b.hotel.guestRating?.score ?? 0) - (a.hotel.guestRating?.score ?? 0));
  }
}

export const SORT_LABELS: Record<SortKey, string> = {
  recommended: "Recommended",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  rating: "Guest rating",
};
