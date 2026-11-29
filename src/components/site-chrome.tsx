import * as React from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { ArrowUpRight, LogOut, Menu, ShieldCheck, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { BookmarksDrawer } from "@/components/bookmarks-drawer";
import { useAuth } from "@/lib/auth-context";
import {
  DEFAULT_SITE_SETTINGS,
  fetchSiteSettings,
  type SiteSettings,
} from "@/lib/site-settings.functions";
import { cn } from "@/lib/utils";

const navItems = [
  { hash: "umkm", label: "UMKM" },
  { hash: "peluang", label: "Potensi" },
  { hash: "grosir", label: "Grosir" },
  { hash: "bermitra", label: "Kerjasama" },
] as const;

const VILLAGE_URL = "https://klepu-sooko.desa.id/";

function useResolvedSiteSettings(override?: SiteSettings): SiteSettings {
  const [loaded, setLoaded] = React.useState<SiteSettings | null>(override ?? null);

  React.useEffect(() => {
    if (override) {
      setLoaded(override);
      return;
    }
    let cancelled = false;
    fetchSiteSettings()
      .then((res) => {
        if (!cancelled) setLoaded(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [override]);

  return loaded ?? DEFAULT_SITE_SETTINGS;
}

// Highlights the nav link of the home-page section currently in view.
function useActiveSection(enabled: boolean) {
  const [active, setActive] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!enabled) {
      setActive(null);
      return;
    }
    const sections = navItems
      .map((item) => document.getElementById(item.hash))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length > 0) {
          visible.sort((a, b) => b.intersectionRatio - a.intersectionRatio);
          setActive(visible[0]!.target.id);
        }
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [enabled]);

  return active;
}

function ScrollProgress() {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
      if (ref.current) ref.current.style.transform = `scaleX(${ratio})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div aria-hidden className="absolute inset-x-0 bottom-0 h-0.5">
      <div ref={ref} className="h-full origin-left scale-x-0 bg-primary" />
    </div>
  );
}

export function SiteHeader({ settings: settingsProp }: { settings?: SiteSettings } = {}) {
  const settings = useResolvedSiteSettings(settingsProp);
  const pathname = useLocation({ select: (location) => location.pathname });
  const active = useActiveSection(pathname === "/");
  const showBookmarks = !pathname.startsWith("/admin") && !pathname.startsWith("/login");

  return (
    <header className="site-header sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-3" aria-label={`${settings.siteName}, beranda`}>
          <span className="grid size-10 place-items-center rounded-2xl bg-primary font-display text-lg font-extrabold text-primary-foreground shadow-clay-dark">
            {(settings.siteName.trim().charAt(0) || "K").toUpperCase()}
          </span>
          <span className="leading-tight">
            <span className="block font-display text-base font-bold">{settings.siteName}</span>
            <span className="block text-xs text-muted-foreground">{settings.siteTagline}</span>
          </span>
        </Link>

        <nav
          className="mx-auto hidden shrink-0 items-center gap-0.5 rounded-full border border-border/80 bg-card/70 p-1 text-sm font-semibold lg:flex"
          aria-label="Navigasi utama"
        >
          {navItems.map((item) => (
            <Link
              key={item.hash}
              to="/"
              hash={item.hash}
              aria-current={active === item.hash ? "location" : undefined}
              className={cn(
                "whitespace-nowrap rounded-full px-3 py-1.5 transition-colors",
                active === item.hash
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground/70 hover:bg-secondary hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          {showBookmarks && <BookmarksDrawer />}
          <AccountControls />
        </div>

        <div className="ml-auto flex items-center gap-2 lg:hidden">
          {showBookmarks && <BookmarksDrawer />}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Buka menu">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetTitle className="font-display text-lg font-bold">Menu</SheetTitle>
              <nav className="mt-6 flex flex-col" aria-label="Navigasi seluler">
                {navItems.map((item) => (
                  <SheetClose asChild key={item.hash}>
                    <Link
                      to="/"
                      hash={item.hash}
                      className="border-b border-border/70 py-3 text-sm font-semibold text-foreground/80 hover:text-primary"
                    >
                      {item.label}
                    </Link>
                  </SheetClose>
                ))}
                <a
                  href={settings.villageWebsiteUrl || VILLAGE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 border-b border-border/70 py-3 text-sm font-semibold text-muted-foreground hover:text-primary"
                >
                  Website Desa <ArrowUpRight className="size-3.5" />
                </a>
              </nav>
              <div className="mt-6 flex flex-col gap-2">
                <AccountControls stacked />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <ScrollProgress />
    </header>
  );
}

function AccountControls({ stacked = false }: { stacked?: boolean }) {
  const { user, isLoggedIn, isAdmin, logout } = useAuth();

  if (!isLoggedIn || !isAdmin) {
    return null;
  }

  return (
    <div className={cn("flex items-center gap-2", stacked && "flex-col items-stretch")}>
      <Button asChild variant="clay" size="sm">
        <Link to="/admin">
          <ShieldCheck className="size-4" /> Admin
        </Link>
      </Button>
      <div className="flex items-center gap-1.5 rounded-xl border border-border/80 bg-muted/40 px-3 py-1.5 text-xs">
        <User className="size-3.5 text-primary" />
        <span className="max-w-[9rem] truncate font-semibold">{user?.fullName}</span>
        <span className="rounded bg-primary/10 px-1 py-0.5 text-[10px] font-bold uppercase text-primary">
          Admin
        </span>
      </div>
      <Button variant="ghost" size="sm" onClick={logout} title="Keluar" className="text-muted-foreground hover:text-destructive">
        <LogOut className="size-4" />
        {stacked && "Keluar"}
      </Button>
    </div>
  );
}

export function SiteFooter({
  compact = false,
  settings: settingsProp,
}: {
  compact?: boolean;
  settings?: SiteSettings;
} = {}) {
  const settings = useResolvedSiteSettings(settingsProp);
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-secondary/40">
      {!compact && (
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Link to="/" className="flex items-center gap-3" aria-label={`${settings.siteName}, beranda`}>
              <span className="grid size-10 place-items-center rounded-2xl bg-primary font-display text-lg font-extrabold text-primary-foreground shadow-clay-dark">
                {(settings.siteName.trim().charAt(0) || "K").toUpperCase()}
              </span>
              <span className="font-display text-base font-bold">{settings.siteName}</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-foreground/75">
              {settings.footerDescription}
            </p>
            {(settings.adminWhatsapp || settings.adminEmail || settings.villageAddress) && (
              <div className="mt-3 space-y-1 text-xs text-foreground/70">
                {settings.villageAddress && <p>{settings.villageAddress}</p>}
                {settings.adminWhatsapp && <p>WhatsApp Pengelola: {settings.adminWhatsapp}</p>}
                {settings.adminEmail && <p>Email: {settings.adminEmail}</p>}
              </div>
            )}
            {settings.socialLinks.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {settings.socialLinks.map((soc, idx) => {
                  const isUrl = /^https?:\/\//i.test(soc.value.trim());
                  return isUrl ? (
                    <a
                      key={`${soc.platform}-${idx}`}
                      href={soc.value.trim()}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-primary/25 bg-background px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/5"
                    >
                      {soc.platform}
                    </a>
                  ) : (
                    <span
                      key={`${soc.platform}-${idx}`}
                      className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground/80"
                    >
                      <strong className="text-primary">{soc.platform}:</strong> {soc.value}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <FooterColumn title="Jelajahi">
            {navItems.map((item) => (
              <Link key={item.hash} to="/" hash={item.hash} className="hover:text-primary">
                {item.label}
              </Link>
            ))}
          </FooterColumn>

          <FooterColumn title="Tautan Desa">
            <Link to="/login" className="hover:text-primary">
              Login Pengelola
            </Link>
            <a
              href={settings.villageWebsiteUrl || VILLAGE_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-primary"
            >
              Website Desa Klepu <ArrowUpRight className="size-3.5" />
            </a>
          </FooterColumn>
        </div>
      )}

      <div className={cn(!compact && "border-t border-border/70")}>
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 text-xs text-foreground/70 sm:px-6 md:flex-row md:items-center md:justify-between">
          <p>&copy; {year} {settings.siteName}. Hak cipta dilindungi.</p>
          <p className="md:text-right">Perkiraan modal dan hasil usaha bersifat gambaran awal, bukan jaminan keuntungan pasti.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="font-display text-sm font-bold uppercase text-foreground">{title}</h3>
      <nav className="mt-4 flex flex-col gap-2.5 text-sm text-foreground/75" aria-label={title}>
        {children}
      </nav>
    </div>
  );
}
