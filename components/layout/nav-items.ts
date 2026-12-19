import { CarFront, LayoutGrid, ScrollText } from "lucide-react";

export const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutGrid },
  { href: "/rentals", label: "Rentals", icon: ScrollText },
  { href: "/vehicles", label: "Fleet", icon: CarFront },
] as const;

export const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
