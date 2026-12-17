/** Single source for site navigation, used by header, mobile menu and footer. */
export const PRIMARY_NAV = [
  { href: "/", label: "Home" },
  { href: "/search", label: "Explore Hotels" },
  { href: "/#destinations", label: "Destinations" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
] as const;

export const FOOTER_NAV = {
  explore: [
    { href: "/search", label: "Explore hotels" },
    { href: "/#destinations", label: "Destinations" },
    { href: "/booking", label: "Find a booking" },
    { href: "/my-bookings", label: "My bookings" },
  ],
  company: [
    { href: "/about", label: "About Casa Rerri" },
    { href: "/contact", label: "Contact us" },
    { href: "/partners", label: "List your property" },
  ],
  policies: [
    { href: "/legal/terms", label: "Terms and conditions" },
    { href: "/legal/privacy", label: "Privacy policy" },
    { href: "/legal/cancellation", label: "Cancellation and refunds" },
  ],
};
