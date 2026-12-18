/** Single source for site navigation, used by header, mobile menu and footer. Hotel stays only — no flights, cars or tours. */

/** Booking.com-style category pills under the header bar. `match` decides the active pill. */
export const CATEGORY_NAV = [
  { href: "/search", label: "All stays", icon: "bed", match: "stays" },
  { href: "/search?kind=hotel", label: "Hotels", icon: "hotel", match: "hotel" },
  { href: "/search?kind=apartment", label: "Apartments", icon: "apartment", match: "apartment" },
  { href: "/#destinations", label: "Destinations", icon: "pin", match: "destinations", desktopOnly: true },
  { href: "/#offers", label: "Special offers", icon: "tag", match: "offers", desktopOnly: true },
] as const;

/** Kept for any page that lists the main sections in prose. */
export const PRIMARY_NAV = [
  { href: "/", label: "Home" },
  { href: "/search", label: "All stays" },
  { href: "/#destinations", label: "Destinations" },
  { href: "/#offers", label: "Special offers" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/help", label: "Help" },
] as const;

/** Booking.com-style footer columns — every link goes to a page that exists. */
export const FOOTER_COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Support",
    links: [
      { href: "/my-bookings", label: "Manage your bookings" },
      { href: "/booking", label: "Find a booking" },
      { href: "/contact", label: "Contact customer service" },
      { href: "/help", label: "Help and FAQs" },
    ],
  },
  {
    title: "Discover",
    links: [
      { href: "/search", label: "All stays" },
      { href: "/search?kind=hotel", label: "Hotels" },
      { href: "/search?kind=apartment", label: "Apartments" },
      { href: "/#destinations", label: "Popular destinations" },
      { href: "/#offers", label: "Special offers" },
    ],
  },
  {
    title: "Terms and settings",
    links: [
      { href: "/legal/privacy", label: "Privacy policy" },
      { href: "/legal/terms", label: "Terms and conditions" },
      { href: "/legal/cancellation", label: "Cancellation and refunds" },
      { href: "/legal/cookies", label: "Cookies policy" },
    ],
  },
  {
    title: "Partners",
    links: [
      { href: "/partners", label: "List your property" },
      { href: "/contact", label: "Partner enquiries" },
    ],
  },
  {
    title: "About",
    links: [
      { href: "/about", label: "About Casa Rerri Stays" },
      { href: "/contact", label: "Contact us" },
    ],
  },
];
