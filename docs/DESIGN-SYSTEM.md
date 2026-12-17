# Design system (v0.1)

Rendered live at `/design-system`. Tokens are defined once in `src/app/globals.css` (`@theme`) and used through Tailwind utilities.

## Principles
Warm, quiet, trustworthy. One accent colour, small radii, hairline borders, low shadows, generous spacing. Photography carries the emotion; the interface stays calm. Prices always shown as totals with taxes; policies always visible before payment.

## Colour
| Token | Hex | Use |
|---|---|---|
| ivory | #f7f3ea | Page ground |
| linen | #efe8da | Alternate bands, wells, skeletons |
| surface | #ffffff | Cards, forms |
| line / line-strong | #e3dacb / #cfc3ae | Hairlines / input borders |
| ink / ink-soft / muted | #231d18 / #4f463e / #7a7066 | Headings / body / captions |
| espresso / espresso-deep | #2e241d / #1b1511 | Primary buttons, dark bands / footer, hero |
| bronze / bronze-deep | #a87b45 / #84602f | Accent, booking CTA / accent text on light (AA) |
| bronze-soft / gold | #e9dcc6 / #d4b07a | Accent tint / accent on dark |
| success, danger, info, warning | + `-soft` tints | Free cancellation, errors, notices |

## Type
Cormorant Garamond (headings, 500–600) + Manrope (everything else). Utilities: `type-display`, `type-h1`, `type-h2`, `type-h3`, `type-title`, `type-body`, `type-small`, `type-label`, `type-eyebrow`. Headings scale fluidly with `clamp()`. Body 16px; inputs 16px so iOS doesn’t zoom.

## Shape, depth, layout
Radius 2 / 4 / 6 / 10px (`--radius-xs…lg`): buttons and inputs 4px, cards 6px, large panels 10px. Shadows `--shadow-card`, `--shadow-raised`, focus ring `--shadow-focus`. Content max width 1240px (`container-page`), 20px gutters on mobile, 32px from tablet.

## Components
Button (accent / primary / secondary / ghost / inverse × sm / md / lg), TextField, SelectField, TextareaField, Checkbox, Badge, StarRating, GuestRating, Money / PriceDisplay, Notification, ErrorMessage, EmptyState, LoadingState, Skeleton, SampleDataNotice, SectionHeading, PhotoSlot, Header, Footer, SearchForm (hero / compact / panel), DestinationField, DateRangeField, GuestSelector, FeaturedHotelCard, HotelResultCard, DestinationCard, HotelGallery, AmenityList, RoomSelector, FilterSidebar, BookingSummary, PriceBreakdownCard, PaymentMethodSelector, RoutePlaceholder.

## Accessibility (WCAG 2.1 AA target for the booking flow)
Visible labels on every field; errors linked with `aria-describedby` and focus moved to the first invalid field; 44px+ touch targets; keyboard-operable autocomplete (combobox), guest popover, gallery and filters; skip link; reduced-motion respected.

## Pending from Casa Rerri
Final logo (current arch mark is a placeholder), confirmed brand colours/fonts if any, and photography. Images render through `PhotoSlot`; set `src` on a `PhotoRef` (Cloudinary URL) and the placeholder is replaced automatically.
