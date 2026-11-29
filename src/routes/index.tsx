import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { UmkmCard } from "@/components/umkm-card";
import { VisiSection } from "@/components/visi-section";
import { Highlight } from "@/components/highlight";
import { VillageBanner } from "@/components/village-banner";
import { B2bSection } from "@/components/b2b-section";
import { SectionBackdrop } from "@/components/section-backdrop";
import { Reveal } from "@/components/reveal";
import { UmkmSummarySection } from "@/components/umkm-summary-section";
import { PotentialsSection } from "@/components/potentials-section";
import { PartnerStepsSection } from "@/components/partner-steps-section";
import { fetchPotentials } from "@/lib/potentials.functions";
import { fetchSiteSettings } from "@/lib/site-settings.functions";
import heroImage from "@/assets/klepu-hero.jpg";
import { type Category, type Umkm } from "@/lib/umkm-data";
import { fetchUmkmList } from "@/lib/umkm.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Desa Klepu — Potensi & Peluang Investasi UMKM Unggulan Ponorogo" },
      { name: "description", content: "Jelajahi peluang investasi lokal paling prospektif di Desa Klepu, Ponorogo. Temukan Kopi Liberika khas, Herbal Kelor-Secang, Keripik Tempe, dan Kerajinan Anyaman." },
      { property: "og:title", content: "Katalog & Peluang Investasi UMKM Desa Klepu, Ponorogo" },
      { property: "og:description", content: "Dukung pertumbuhan ekonomi desa melalui produk-produk unggulan Klepu: Kopi Liberika, Minuman Herbal, Kerajinan Anyaman, & Kuliner Lokal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Desa Klepu — Potensi & Peluang Investasi UMKM Unggulan Ponorogo" },
      { name: "twitter:description", content: "Jelajahi peluang investasi UMKM aktif & potensi ekonomi kreatif Desa Klepu, Sooko, Ponorogo." },
    ],
  }),
  loader: async () => {
    const [umkmList, potentials, siteSettings] = await Promise.all([
      fetchUmkmList(),
      fetchPotentials(),
      fetchSiteSettings(),
    ]);
    return { umkmList, potentials, siteSettings };
  },
  errorComponent: () => <div className="p-10 text-center">Data UMKM belum dapat dimuat. Coba muat ulang halaman.</div>,
  component: HomePage,
});

const categories = ["Semua", "Kopi", "Herbal", "Makanan", "Kerajinan", "Kuliner"] as const;
const ITEMS_PER_PAGE = 6;

function HomePage() {
  const { umkmList, potentials, siteSettings } = Route.useLoaderData();
  const [category, setCategory] = useState<(typeof categories)[number]>("Semua");
  const [currentPage, setCurrentPage] = useState(1);

  const filtered = useMemo(
    () => (category === "Semua" ? umkmList : umkmList.filter((item) => item.category === (category as Category))),
    [category, umkmList],
  );
  const activeCategoryCount = useMemo(() => new Set(umkmList.map((item) => item.category)).size, [umkmList]);

  useEffect(() => {
    setCurrentPage(1);
  }, [category]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(start, start + ITEMS_PER_PAGE);
  }, [filtered, safePage]);

  const goToPage = (page: number) => {
    const next = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(next);
    if (typeof document !== "undefined") {
      document.getElementById("umkm")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground antialiased">
      <SiteHeader settings={siteSettings} />
      <main>
        <SectionBackdrop variant="hero">
        <section id="beranda" className="mx-auto max-w-6xl px-5 pb-12 pt-10 sm:px-6 lg:pt-14">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <h1 className="max-w-xl font-display text-5xl font-extrabold leading-[1.02] sm:text-6xl">
                Dukung usaha desa, <Highlight>tumbuh bersama</Highlight> Klepu.
              </h1>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted-foreground">
                Kopi liberika, minuman herbal, keripik tempe, hingga kerajinan anyaman asli Desa Klepu. Anda bisa membeli langsung, kulakan untuk toko, atau <Highlight>ikut membantu modal usaha warga</Highlight>.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild variant="clay" size="lg"><Link to="/" hash="umkm">Jelajahi UMKM <ArrowRight /></Link></Button>
                <Button asChild variant="outline" size="lg" className="h-11 rounded-2xl shadow-clay"><a href={siteSettings.villageWebsiteUrl} target="_blank" rel="noreferrer">Kunjungi Website Desa <ArrowUpRight /></a></Button>
              </div>
              <div className="mt-9 grid max-w-xl grid-cols-2 gap-4 sm:grid-cols-3">
                {[
                  [String(umkmList.length), "UMKM aktif"],
                  [String(activeCategoryCount), "Kategori produk"],
                  [String(potentials.length), "Peluang usaha"],
                ].map(([value, label]) => (
                  <div key={label} className="rounded-3xl bg-card px-5 py-4 shadow-clay">
                    <p className="font-display text-3xl font-extrabold text-primary">{value}</p>
                    <p className="mt-0.5 text-xs font-medium text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
            </div>
            <HeroCarousel umkmList={umkmList} />
          </div>
        </section>
        </SectionBackdrop>

        <SectionBackdrop variant="tint">
          <VisiSection />
        </SectionBackdrop>

        <SectionBackdrop variant="grid">
          <UmkmSummarySection />
        </SectionBackdrop>

        <SectionBackdrop variant="wave" className="mt-16 py-6">
        <section id="umkm" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:px-6">
          <Reveal className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="font-display text-xs font-bold uppercase text-primary">Lapak Desa</p>
              <h2 className="mt-1 font-display text-3xl font-extrabold sm:text-4xl">Pilih UMKM, <Highlight>lihat produk & potensinya</Highlight></h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">Di setiap profil UMKM, Anda bisa mengecek ketersediaan produk, harga kulakan, hingga rencana pengembangan usaha sebelum menghubungi pengelola.</p>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter kategori UMKM">
              {categories.map((item) => (
                <Button key={item} type="button" size="sm" variant={category === item ? "clay" : "outline"} onClick={() => setCategory(item)} className={cn("rounded-xl", category !== item && "shadow-none")}>{item}</Button>
              ))}
            </div>
          </Reveal>
          <div className="mt-9 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {paginated.map((item, index) => (
              <Reveal key={item.id} delay={(index % 3) * 90} className="h-full"><UmkmCard item={item} /></Reveal>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-6 sm:flex-row">
              <p className="text-xs font-medium text-muted-foreground">
                Menampilkan {(safePage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(safePage * ITEMS_PER_PAGE, filtered.length)} dari {filtered.length} UMKM
              </p>
              <nav aria-label="Navigasi halaman UMKM" className="flex flex-wrap items-center justify-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={safePage <= 1}
                  onClick={() => goToPage(safePage - 1)}
                  className="gap-1 rounded-xl px-3 text-xs"
                >
                  <ChevronLeft className="size-3.5" /> Sebelumnya
                </Button>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                  <Button
                    key={page}
                    type="button"
                    size="sm"
                    variant={page === safePage ? "clay" : "outline"}
                    onClick={() => goToPage(page)}
                    className={cn("size-8 rounded-xl p-0 text-xs font-bold", page !== safePage && "shadow-none")}
                  >
                    {page}
                  </Button>
                ))}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={safePage >= totalPages}
                  onClick={() => goToPage(safePage + 1)}
                  className="gap-1 rounded-xl px-3 text-xs"
                >
                  Berikutnya <ChevronRight className="size-3.5" />
                </Button>
              </nav>
            </div>
          )}
        </section>
        </SectionBackdrop>

        <SectionBackdrop variant="warm">
          <PotentialsSection potentials={potentials} />
        </SectionBackdrop>

        <SectionBackdrop variant="tint">
          <B2bSection umkmList={umkmList} />
        </SectionBackdrop>

        <SectionBackdrop variant="rings">
          <PartnerStepsSection />
        </SectionBackdrop>

        <VillageBanner />
      </main>
      <SiteFooter settings={siteSettings} />
    </div>
  );
}

function HeroCarousel({ umkmList }: { umkmList: Umkm[] }) {
  const [active, setActive] = useState(0);
  const slides = useMemo(() => [
    { image: heroImage, alt: "Ragam produk unggulan Desa Klepu", title: "Produk Desa Klepu", note: `${umkmList.length} UMKM aktif` },
    ...umkmList
      .filter((item, index, all) => all.findIndex((other) => other.image === item.image) === index && item.image !== heroImage)
      .map((item) => ({ image: item.image, alt: item.imageAlt, title: item.name, note: item.price ? `Harga ${item.price}` : `Kebutuhan modal ${item.investment}` })),
  ], [umkmList]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), 4500);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  const go = (step: number) => setActive((current) => (current + step + slides.length) % slides.length);
  const current = slides[active]!;

  return (
    <div className="relative pb-4">
      <div className="relative aspect-[6/5] w-full overflow-hidden rounded-[2.5rem] shadow-[0_18px_0_var(--shadow-soft)]" aria-roledescription="carousel" aria-label="Galeri produk Desa Klepu">
        {slides.map((slide, index) => (
          <img
            key={slide.title}
            src={slide.image}
            alt={slide.alt}
            width={1200}
            height={1000}
            fetchPriority={index === 0 ? "high" : "low"}
            loading={index === 0 ? "eager" : "lazy"}
            decoding="async"
            className={cn("absolute inset-0 size-full object-cover transition-opacity duration-700 motion-reduce:transition-none", index === active ? "opacity-100" : "opacity-0")}
            aria-hidden={index === active ? undefined : true}
          />
        ))}
        <button type="button" onClick={() => go(-1)} aria-label="Gambar sebelumnya" className="absolute left-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-card/90 text-foreground shadow-clay transition hover:bg-card">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={() => go(1)} aria-label="Gambar berikutnya" className="absolute right-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-card/90 text-foreground shadow-clay transition hover:bg-card">
          <ChevronRight className="size-5" />
        </button>
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
          {slides.map((slide, index) => (
            <button
              key={slide.title}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Tampilkan ${slide.title}`}
              aria-current={index === active}
              className={cn("h-2 rounded-full bg-card/70 transition-all", index === active ? "w-6 bg-card" : "w-2")}
            />
          ))}
        </div>
      </div>
      <div className="absolute -bottom-1 left-2 -rotate-2 rounded-2xl bg-accent px-4 py-3 shadow-clay-dark sm:-left-4">
        <p className="font-display text-sm font-bold text-accent-foreground">{current.title}</p>
        <p className="text-xs font-medium text-accent-foreground/85">{current.note}</p>
      </div>
    </div>
  );
}