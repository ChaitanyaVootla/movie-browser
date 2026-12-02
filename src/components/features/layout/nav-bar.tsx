"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Search,
  Sparkles,
  Compass,
  Shield,
  Library,
  User,
  Spotlight,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CountrySelector } from "./country-selector";
import { UserMenu, LoginDialog, useLoginDialog, SettingsMenu } from "@/components/features/auth";
import { NotificationBell } from "@/components/features/notifications/notification-bell";
import { useSearch } from "@/components/features/search/search-context";
import { useUsername } from "@/hooks/use-username";
import { SPOTLIGHT_PATH, isImmersivePath, isSpotlightPath } from "@/lib/features/paths";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Overrides the default "pathname starts with href" check. */
  isActive?: (pathname: string | null) => boolean;
}

const navItems: NavItem[] = [
  { href: "/browse", label: "Browse", icon: Compass },
  { href: "/topics", label: "Topics", icon: Sparkles },
  // Lit on the index and on every page it lists (/universe/*, /year/*).
  { href: SPOTLIGHT_PATH, label: "Spotlight", icon: Spotlight, isActive: isSpotlightPath },
];

const authNavItems = [{ href: "/library", label: "Library", icon: Library }];

export function NavBar() {
  const pathname = usePathname();
  const router = useRouter();
  // Nav links are on every page, so viewport prefetch fetched /browse, /topics
  // and /discussions on EVERY page view (~14k RSC requests / 3h at the origin,
  // ~95% Cloudflare misses, Nov 16 2026). Prefetch on intent instead: hover or
  // keyboard focus still warms the route well before the click lands.
  const intentPrefetch = (href: string) => ({
    prefetch: false as const,
    onMouseEnter: () => router.prefetch(href),
    onFocus: () => router.prefetch(href),
  });
  const { data: session, status } = useSession();
  const [isScrolled, setIsScrolled] = useState(false);
  const { isOpen, openLoginDialog, setIsOpen } = useLoginDialog();
  const { open: isSearchOpen, setOpen: setSearchOpen } = useSearch();
  const { username } = useUsername();

  const isAuthenticated = status === "authenticated";
  const isLoading = status === "loading";
  const isAdmin = session?.user?.role === "admin";

  // Only home + movie/series detail pages render dark imagery under the
  // transparent navbar (person hero is a themed gradient). White text is only
  // correct while transparent over that imagery; everywhere else (including the
  // scrolled bg-background/95 state) text must follow the theme.
  const isHeroRoute =
    pathname === "/" || pathname?.startsWith("/movie/") || pathname?.startsWith("/series/");
  // Feature pages (universe guides, year in review) own the whole screen: there
  // the navbar shrinks to two small floating clusters with no bar behind them,
  // slides away while the reader scrolls down and comes back on the way up.
  // Those pages are always dark, so the over-imagery (white) treatment applies.
  const isImmersive = isImmersivePath(pathname);
  const [navHidden, setNavHidden] = useState(false);
  const overHero = (!isScrolled && Boolean(isHeroRoute)) || isImmersive;
  const floatingCluster = isImmersive
    ? "pointer-events-auto rounded-full border border-white/10 bg-black/45 px-2.5 py-1 backdrop-blur-md"
    : "";

  const navLinkClass = (active: boolean) =>
    cn(
      "gap-2 cursor-pointer",
      overHero
        ? "text-white/90 hover:text-white hover:bg-white/10"
        : "text-foreground/80 hover:text-foreground",
      active && (overHero ? "text-white bg-white/10" : "text-foreground bg-accent")
    );

  // Detect OS for keyboard shortcut display (client-side only)
  // MUST start identical on server and client: a lazy initializer that read
  // navigator here rendered "Ctrl" against the server's "⌘" for every non-Mac
  // visitor → React #418 on every page and a full client re-render. The effect
  // corrects it after hydration.
  const [isMac, setIsMac] = useState(true);
  useEffect(() => {
    const isMacOS = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
    if (isMac !== isMacOS) {
      setIsMac(isMacOS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reset scroll state on navigation, then track scroll position
  useEffect(() => {
    setIsScrolled(window.scrollY > 20);
    setNavHidden(false);

    let lastY = window.scrollY;
    const handleScroll = () => {
      const y = window.scrollY;
      setIsScrolled(y > 20);
      // Hide on the way down (past the first screenful of intent), show on the way up.
      if (Math.abs(y - lastY) > 6) {
        setNavHidden(y > 160 && y > lastY);
        lastY = y;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [pathname]);

  return (
    <>
      <header
        data-testid="nav-header"
        className={cn(
          "fixed top-0 left-0 right-0 z-50 w-full transition-all duration-300",
          "pt-[env(safe-area-inset-top,0px)]",
          "hidden md:block", // Hide on mobile - using MobileBottomNav instead
          isImmersive
            ? cn("pointer-events-none bg-transparent", navHidden && "-translate-y-full")
            : isScrolled
              ? "bg-background/95 backdrop-blur-xl border-b border-border/40 shadow-sm"
              : "bg-transparent"
        )}
      >
        <div
          className={cn(
            "flex items-center justify-between px-3 md:px-4 lg:px-6",
            isImmersive ? "h-14" : "h-16"
          )}
        >
          {/* Left side: Logo + Navigation */}
          <div className={cn("flex items-center gap-2 md:gap-4", floatingCluster)}>
            {/* Logo */}
            <Link
              href="/"
              data-testid="nav-logo"
              // Always-rendered on every page; prefetching home's 22KB RSC
              // payload per page view is wasted weight — home loads on demand.
              prefetch={false}
              className="flex items-center gap-2 font-bold text-xl group"
            >
              <Image
                src="/popcorn-lite.png"
                alt="TMB"
                width={28}
                height={28}
                className="group-hover:rotate-6 group-hover:scale-110 transition-all duration-200"
              />
              <span
                className={cn(
                  "hidden sm:inline-block tracking-wider font-extrabold",
                  overHero ? "text-white drop-shadow-md" : "text-foreground"
                )}
              >
                TMB
              </span>
            </Link>

            {/* On feature pages the links are hidden, so keep one way back to the index. */}
            {isImmersive && (
              <Link
                href={SPOTLIGHT_PATH}
                prefetch={false}
                className="hidden rounded-full px-2 py-1 text-xs font-semibold text-white/75 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:inline-flex"
              >
                Spotlight
              </Link>
            )}

            {/* Desktop Navigation */}
            <nav
              data-testid="nav-desktop"
              className={cn("hidden items-center gap-0.5", isImmersive ? "md:hidden" : "md:flex")}
            >
              {navItems.map(({ href, label, icon: Icon, isActive }) => (
                <Link
                  key={href}
                  href={href}
                  {...intentPrefetch(href)}
                  data-testid={`nav-${label.toLowerCase()}`}
                >
                  <Button
                    variant="ghost"
                    className={navLinkClass(
                      isActive ? isActive(pathname) : Boolean(pathname?.startsWith(href))
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </Button>
                </Link>
              ))}
              {/* Auth-only nav items */}
              {isAuthenticated &&
                authNavItems.map(({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    {...intentPrefetch(href)}
                    data-testid={`nav-${label.toLowerCase()}`}
                  >
                    <Button
                      variant="ghost"
                      className={navLinkClass(Boolean(pathname?.startsWith(href)))}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </Button>
                  </Link>
                ))}
              {/* Profile — primary destination beside Watchlist. Falls back to
                  /settings (username-claim bootstrap) when no username is set. */}
              {isAuthenticated && (
                <Link
                  href={username ? `/u/${username}` : "/settings"}
                  {...intentPrefetch(username ? `/u/${username}` : "/settings")}
                  data-testid="nav-profile"
                >
                  <Button
                    variant="ghost"
                    className={navLinkClass(
                      Boolean(username && pathname?.startsWith(`/u/${username}`))
                    )}
                  >
                    <User className="h-4 w-4" />
                    Profile
                  </Button>
                </Link>
              )}
              {/* Admin link - only visible to admins */}
              {isAdmin && (
                <Link href="/admin" data-testid="nav-admin">
                  <Button
                    variant="ghost"
                    className={navLinkClass(Boolean(pathname?.startsWith("/admin")))}
                  >
                    <Shield className="h-4 w-4" />
                    Admin
                  </Button>
                </Link>
              )}
            </nav>
          </div>

          {/* Right side: Search & Actions */}
          <div
            className={cn("flex items-center", isImmersive ? "gap-1.5" : "gap-3", floatingCluster)}
          >
            {/* Desktop Search Trigger - Compact */}
            <button
              data-testid="nav-search"
              onClick={() => setSearchOpen(true)}
              className={cn(
                "hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-sm transition-colors",
                overHero
                  ? "bg-white/10 hover:bg-white/15 text-white/70"
                  : "bg-muted/50 hover:bg-muted text-muted-foreground"
              )}
            >
              <Search className="h-3.5 w-3.5" />
              <kbd
                className={cn(
                  "h-5 items-center gap-0.5 rounded border px-1.5 font-mono text-[10px]",
                  isImmersive ? "hidden" : "inline-flex",
                  overHero
                    ? "border-white/20 bg-white/10 text-white/60"
                    : "border-border bg-background text-muted-foreground"
                )}
              >
                {isMac ? "⌘" : "Ctrl"}K
              </kbd>
            </button>

            {/* Country Selector */}
            {!isImmersive && <CountrySelector compact className="hidden sm:flex" />}

            {/* Auth: User Menu with theme toggle, or Settings + Sign In for non-auth */}
            {isAuthenticated ? (
              <>
                {!isImmersive && <NotificationBell />}
                <UserMenu />
              </>
            ) : (
              <>
                {/* Settings dropdown for non-authenticated users */}
                {!isImmersive && <SettingsMenu />}
                <Button
                  variant="default"
                  size="sm"
                  className="hidden sm:flex"
                  onClick={() => openLoginDialog()}
                  disabled={isLoading}
                >
                  {isLoading ? "..." : "Sign In"}
                </Button>
              </>
            )}

            {/* Mobile hamburger menu removed - using MobileBottomNav instead */}
          </div>
        </div>
      </header>

      {/* Login Dialog */}
      <LoginDialog open={isOpen} onOpenChange={setIsOpen} />
    </>
  );
}
