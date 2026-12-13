import { Building2, FileText, Landmark, LayoutGrid, PiggyBank, Scale, ShieldCheck, Target, TrendingUp, Wallet } from "lucide-react";

import { CalendarIcon, HeartIcon, ListIcon, type AppNavItem } from "@/components/glass";

/**
 * Central navigation config (plan §3). Every link in the shell and every
 * link from the Σύνοψη screen to another section goes through `routeHref`.
 */

/** The routes of the new information architecture (plan §3). */
export type AppRoute =
  | "/"
  | "/spending"
  | "/obligations"
  | "/browse"
  | "/browse/accounts"
  | "/browse/debt"
  | "/browse/insurance"
  | "/browse/budget"
  | "/browse/goals"
  | "/browse/investments"
  | "/browse/nutrition"
  | "/browse/leases"
  | "/browse/documents";

/*
 * ===================== TEMPORARY HREF MAP — WAVE 3 FLIPS THESE =====================
 * The new routes do not exist yet. Until a route is built, its links point at the
 * EXISTING page that holds that information today. When wave 3 ships a route,
 * delete its line here (routeHref then returns the real route).
 */
export const TEMPORARY_HREFS: Partial<Record<AppRoute, string>> = {};
/* =================================================================================== */

export function routeHref(route: AppRoute): string {
  return TEMPORARY_HREFS[route] ?? route;
}

/** Routes that refresh every 60 s and on tab focus (as the old home screen did). */
export const AUTO_REFRESH_ROUTES: readonly string[] = ["/"];

const BROWSE_GROUP = "Browse";

export const APP_NAV: AppNavItem[] = [
  { href: routeHref("/"), label: "Summary", icon: <HeartIcon />, color: "day" },
  { href: routeHref("/spending"), label: "Transactions", icon: <ListIcon />, color: "count" },
  { href: routeHref("/obligations"), label: "Obligations", icon: <CalendarIcon />, color: "bills" },
  { href: routeHref("/browse/budget"), label: "Budget", icon: <PiggyBank strokeWidth={2.2} />, color: "cash", inTabBar: false },
  { href: routeHref("/browse"), label: "Browse", icon: <LayoutGrid strokeWidth={2.2} />, color: "day" },
  { href: routeHref("/browse/accounts"), label: "Money & accounts", icon: <Wallet strokeWidth={2.2} />, color: "cash", group: BROWSE_GROUP, inTabBar: false },
  { href: routeHref("/browse/debt"), label: "Loans & cards", icon: <Landmark strokeWidth={2.2} />, color: "debt", group: BROWSE_GROUP, inTabBar: false },
  { href: routeHref("/browse/insurance"), label: "Insurance", icon: <ShieldCheck strokeWidth={2.2} />, color: "health", group: BROWSE_GROUP, inTabBar: false },
  { href: routeHref("/browse/goals"), label: "Goals · Level 2", icon: <Target strokeWidth={2.2} />, color: "goal", group: BROWSE_GROUP, inTabBar: false },
  { href: routeHref("/browse/investments"), label: "Investments", icon: <TrendingUp strokeWidth={2.2} />, color: "count", group: BROWSE_GROUP, inTabBar: false },
  { href: routeHref("/browse/nutrition"), label: "Nutrition", icon: <Scale strokeWidth={2.2} />, color: "food", group: BROWSE_GROUP, inTabBar: false },
  { href: routeHref("/browse/leases"), label: "Property & leases", icon: <Building2 strokeWidth={2.2} />, color: "home", group: BROWSE_GROUP, inTabBar: false },
  { href: routeHref("/browse/documents"), label: "Documents & statements", icon: <FileText strokeWidth={2.2} />, color: "doc", group: BROWSE_GROUP, inTabBar: false },
];
