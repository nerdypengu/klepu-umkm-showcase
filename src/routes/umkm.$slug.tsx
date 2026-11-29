import * as React from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Boxes,
  Check,
  CircleAlert,
  Clock,
  ListChecks,
  MapPin,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  Sprout,
  Store,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { LazyVideo } from "@/components/lazy-video";
import { InvestmentPie } from "@/components/investment-pie";
import { InvestmentScoreCard } from "@/components/investment-score";
import { fetchUmkmList } from "@/lib/umkm.functions";
import { useBookmarks } from "@/lib/bookmarks";
import { toast } from "sonner";
import { AjukanMinatDialog } from "@/components/ajukan-minat-dialog";
import { WholesaleRequestDialog } from "@/components/wholesale-request-dialog";
import { buildCustomWaUrl } from "@/lib/contact-utils";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/umkm/$slug")({
  loader: async ({ params }) => {
    const list = await fetchUmkmList();
    const item = list.find((candidate) => candidate.slug === params.slug);
    if (!item) throw notFound();
    return {
      item,
      related: list.filter((candidate) => candidate.slug !== item.slug).slice(0, 3),
      allUmkms: list,
    };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.item ? `${loaderData.item.name} (${loaderData.item.category}) — Potensi & Investasi Desa Klepu` : "UMKM Tidak Ditemukan — Desa Klepu" },
      { name: "description", content: loaderData?.item ? `${loaderData.item.name}: ${loaderData.item.summary} Kebutuhan modal indikatif ${loaderData.item.investment}. Pelajari fakta usaha & analisa pasarnya.` : "Profil UMKM Desa Klepu tidak ditemukan." },
      { property: "og:title", content: loaderData?.item ? `${loaderData.item.name} — Peluang Investasi Produk ${loaderData.item.category}` : "UMKM Tidak Ditemukan" },
      { property: "og:description", content: loaderData?.item ? `${loaderData.item.summary} Indikasi modal: ${loaderData.item.investment}. Temukan detail lengkapnya di Showcase UMKM Desa Klepu.` : "Profil UMKM Desa Klepu tidak ditemukan." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: loaderData?.item ? `${loaderData.item.name} — Potensi UMKM ${loaderData.item.category} Klepu` : "UMKM Tidak Ditemukan" },
      { name: "twitter:description", content: loaderData?.item.summary ?? "Profil UMKM Desa Klepu tidak ditemukan." },
      ...(loaderData?.item.image?.startsWith("https://")
        ? [
            { property: "og:image", content: loaderData.item.image },
            { name: "twitter:image", content: loaderData.item.image },
          ]
        : []),
    ],
  }),
  errorComponent: () => <div className="p-10 text-center">Data UMKM belum dapat dimuat. Coba muat ulang halaman.</div>,
  notFoundComponent: UmkmNotFound,
  component: UmkmDetailPage,
});

function UmkmDetailPage() {
  const { item, related, allUmkms } = Route.useLoaderData();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const saved = isBookmarked(item.slug);
  const [activeTab, setActiveTab] = React.useState<"produk" | "kemitraan">(() => {
    if (typeof window !== "undefined" && window.location.hash === "#kemitraan") {
      return "kemitraan";
    }
    return "produk";
  });

  const switchTab = (tab: "produk" | "kemitraan") => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", tab === "kemitraan" ? "#kemitraan" : window.location.pathname);
    }
  };

  React.useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === "#kemitraan") {
        setActiveTab("kemitraan");
      } else if (window.location.hash === "#produk") {
        setActiveTab("produk");
      }
    };
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        {/* Hero Section: Ringkasan Produk Bersahabat */}
        <section className="mx-auto max-w-6xl px-5 pb-8 pt-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/"
              hash="umkm"
              className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:text-accent"
            >
              <ArrowLeft className="size-4" /> Kembali ke daftar UMKM
            </Link>
            <Button
              type="button"
              variant={saved ? "clay" : "outline"}
              size="sm"
              onClick={() => {
                const nowSaved = toggleBookmark(item.slug);
                toast.success(nowSaved ? `${item.name} disimpan` : `${item.name} dihapus dari simpanan`);
              }}
              className="gap-1.5 rounded-full font-semibold"
            >
              <Bookmark className={cn("size-4", saved && "fill-current")} />
              <span>{saved ? "Tersimpan" : "Simpan"}</span>
            </Button>
          </div>
          <div className="mt-7 grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-secondary px-3.5 py-1 text-xs font-bold text-secondary-foreground">
                  {item.category}
                </span>
                <span className="rounded-full border border-border px-3.5 py-1 text-xs font-semibold text-muted-foreground">
                  {item.product}
                </span>
              </div>
              <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl text-foreground">
                {item.name}
              </h1>
              <p className="mt-5 max-w-xl text-base sm:text-lg leading-relaxed text-muted-foreground">
                {item.summary}
              </p>
              <div className="mt-7 flex flex-wrap gap-3 text-sm">
                <div className="rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-clay">
                  <span className="block text-xs font-bold text-muted-foreground">Harga Satuan</span>
                  <strong className="font-display text-base text-primary">
                    {item.price || "Tersedia Kulakan"}
                  </strong>
                </div>
                <div className="rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-clay">
                  <span className="block text-xs font-bold text-muted-foreground">Ketersediaan Stok</span>
                  <span className="font-semibold text-foreground">
                    {item.stockInfo?.statusLabel || (item.stockInfo?.status === "ready" ? "Barang Siap Kirim" : "Tersedia")}
                  </span>
                </div>
                <div className="rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-clay">
                  <span className="block text-xs font-bold text-muted-foreground">Pengrajin / Pemilik</span>
                  <span className="font-semibold text-foreground">{item.owner}</span>
                </div>
              </div>
            </div>
            <img
              src={item.image}
              alt={item.imageAlt}
              width={900}
              height={720}
              className="aspect-[5/4] w-full rounded-[2rem] object-cover shadow-[0_14px_0_var(--shadow-soft)]"
            />
          </div>
        </section>

        {/* Tab Switcher: Ramah Lansia, Jelas, Tombol Besar */}
        <nav
          aria-label="Mode Tampilan Profil UMKM"
          className="sticky top-16 z-30 border-y border-border/80 bg-background/95 py-3 backdrop-blur-md shadow-sm"
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 sm:px-6">
            <div className="flex w-full items-center gap-2 rounded-2xl bg-secondary/80 p-1.5 sm:w-auto">
              <button
                type="button"
                onClick={() => switchTab("produk")}
                className={cn(
                  "flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm sm:text-base font-bold transition-all",
                  activeTab === "produk"
                    ? "bg-primary text-primary-foreground shadow-clay"
                    : "text-muted-foreground hover:text-foreground hover:bg-background/60"
                )}
              >
                <ShoppingBag className="size-4 sm:size-5" />
                <span>Beli & Kulakan Produk</span>
              </button>
              <button
                type="button"
                onClick={() => switchTab("kemitraan")}
                className={cn(
                  "flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm sm:text-base font-bold transition-all",
                  activeTab === "kemitraan"
                    ? "bg-primary text-primary-foreground shadow-clay"
                    : "text-muted-foreground hover:text-foreground hover:bg-background/60"
                )}
              >
                <TrendingUp className="size-4 sm:size-5" />
                <span>Peluang & Kerjasama Usaha</span>
              </button>
            </div>

            {item.whatsapp && activeTab === "produk" && (
              <Button
                asChild
                variant="default"
                size="sm"
                className="hidden md:inline-flex gap-2 rounded-2xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
              >
                <a
                  href={`${item.whatsapp}&text=${encodeURIComponent(`Halo ${item.owner || "Pengelola"}, saya melihat produk ${item.product || item.name} di web Desa Klepu dan ingin bertanya informasi pemesanan.`)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle className="size-4" /> Hubungi via WhatsApp
                </a>
              </Button>
            )}
          </div>
        </nav>

        {/* ======================================================== */}
        {/* TAB 1: BELI & KULAKAN PRODUK (Fokus Belanja & Stok)       */}
        {/* ======================================================== */}
        {activeTab === "produk" && (
          <div className="divide-y divide-border/80">
            {/* Seksi Informasi Ketersediaan Stok & Pembelian Grosir */}
            {(item.stockInfo || item.wholesaleInfo) && (
              <section className="bg-secondary/30 py-12">
                <div className="mx-auto max-w-6xl px-5 sm:px-6">
                  <div className="grid gap-6 lg:grid-cols-2">
                    {/* Card 1: Stok & Kemampuan Produksi */}
                    {item.stockInfo && (
                      <div className="flex flex-col justify-between rounded-3xl border border-border bg-card p-6 shadow-clay sm:p-8">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
                                <Boxes className="size-6" />
                              </span>
                              <div>
                                <p className="font-display text-xs font-bold uppercase tracking-wider text-primary">Ketersediaan Produk</p>
                                <h3 className="font-display text-xl font-extrabold sm:text-2xl text-foreground">Stok & Kemampuan Buat</h3>
                              </div>
                            </div>
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                              item.stockInfo.status === "ready"
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                                : item.stockInfo.status === "preorder"
                                ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20"
                                : "bg-muted text-muted-foreground"
                            }`}>
                              <span className="size-2 rounded-full bg-current animate-pulse" />
                              {item.stockInfo.statusLabel || (item.stockInfo.status === "ready" ? "Barang Siap Kirim" : "Pesan Dulu (PO)")}
                            </span>
                          </div>

                          <p className="mt-4 text-sm text-muted-foreground leading-relaxed">
                            {item.stockInfo.note || `Informasi stok barang dan kemampuan pengrajin menyiapkan pesanan ${item.name}.`}
                          </p>

                          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                            {typeof item.stockInfo.quantity === "number" && (
                              <div className="rounded-2xl border border-border/80 bg-background p-3.5">
                                <span className="block text-xs font-bold text-muted-foreground uppercase">Stok Siap Kirim</span>
                                <span className="mt-1 block font-display text-xl font-black text-foreground">
                                  {item.stockInfo.quantity} <span className="text-xs font-semibold text-muted-foreground">{item.stockInfo.unit || "unit"}</span>
                                </span>
                              </div>
                            )}
                            {item.stockInfo.weeklyCapacity && (
                              <div className="rounded-2xl border border-border/80 bg-background p-3.5">
                                <span className="block text-xs font-bold text-muted-foreground uppercase">Kemampuan Mingguan</span>
                                <span className="mt-1 block font-display text-sm font-bold text-foreground">
                                  {item.stockInfo.weeklyCapacity}
                                </span>
                              </div>
                            )}
                            {item.stockInfo.leadTime && (
                              <div className="rounded-2xl border border-border/80 bg-background p-3.5 col-span-2 sm:col-span-1">
                                <span className="block text-xs font-bold text-muted-foreground uppercase">Lama Pembuatan</span>
                                <span className="mt-1 block font-display text-sm font-bold text-foreground">
                                  {item.stockInfo.leadTime}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-6 border-t border-border/60 pt-4 flex items-center justify-between text-xs text-muted-foreground">
                          <span>Diperbarui langsung oleh pengelola usaha</span>
                          <span className="font-semibold text-foreground">Desa Klepu</span>
                        </div>
                      </div>
                    )}

                    {/* Card 2: Pembelian Grosir & Kulakan Toko */}
                    {item.wholesaleInfo && item.wholesaleInfo.isAvailable && (
                      <div className="flex flex-col justify-between rounded-3xl border border-primary/30 bg-primary/[0.04] p-6 shadow-clay sm:p-8">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <span className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-clay">
                                <Store className="size-6" />
                              </span>
                              <div>
                                <p className="font-display text-xs font-bold uppercase tracking-wider text-primary">Kulakan Toko & Warung</p>
                                <h3 className="font-display text-xl font-extrabold sm:text-2xl text-foreground">Harga Khusus Beli Banyak</h3>
                              </div>
                            </div>
                            <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-extrabold text-primary">
                              Harga Kulakan
                            </span>
                          </div>

                          <div className="mt-5 flex flex-wrap items-baseline gap-2">
                            <span className="font-display text-3xl font-extrabold text-primary sm:text-4xl">
                              {item.wholesaleInfo.priceDisplay || `Rp${item.wholesaleInfo.pricePerUnit.toLocaleString("id-ID")} / bungkus`}
                            </span>
                            <span className="text-xs font-bold text-muted-foreground">
                              (Minimal pembelian {item.wholesaleInfo.minOrder} {item.wholesaleInfo.minOrderUnit})
                            </span>
                          </div>

                          {item.wholesaleInfo.tiers && item.wholesaleInfo.tiers.length > 0 && (
                            <div className="mt-5 space-y-2">
                              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Daftar Potongan Harga (Makin Banyak Makin Murah):</span>
                              <div className="grid gap-2 sm:grid-cols-2">
                                {item.wholesaleInfo.tiers.map((tier) => (
                                  <div key={tier.label} className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs shadow-sm">
                                    <span className="font-medium text-muted-foreground">{tier.label}</span>
                                    <strong className="font-bold text-primary">Rp{tier.price.toLocaleString("id-ID")}</strong>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {item.wholesaleInfo.packagingOptions && item.wholesaleInfo.packagingOptions.length > 0 && (
                            <div className="mt-4 space-y-1.5">
                              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Pilihan Kemasan Produk:</span>
                              <ul className="space-y-1.5 text-xs text-muted-foreground">
                                {item.wholesaleInfo.packagingOptions.map((opt) => (
                                  <li key={opt} className="flex items-center gap-2">
                                    <Check className="size-3.5 text-primary shrink-0" />
                                    <span>{opt}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {item.wholesaleInfo.notes && (
                            <p className="mt-4 rounded-xl border border-border/70 bg-background/80 p-3 text-xs leading-relaxed text-muted-foreground">
                              <strong className="text-foreground">Catatan Grosir:</strong> {item.wholesaleInfo.notes}
                            </p>
                          )}
                        </div>

                        <div className="mt-7 flex flex-wrap items-center gap-3 pt-4 border-t border-border/60">
                          {item.whatsapp && (
                            <Button asChild variant="default" size="sm" className="gap-2 rounded-2xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm">
                              <a
                                href={buildCustomWaUrl(
                                  item.whatsapp,
                                  `Halo ${item.owner || "Pengelola"}, saya tertarik untuk kulakan / beli grosir produk ${item.product || item.name} sebanyak minimal ${item.wholesaleInfo.minOrder} ${item.wholesaleInfo.minOrderUnit}. Mohon info ketersediaan stok & cara pengirimannya.`,
                                ) || item.whatsapp}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <MessageCircle className="size-4" /> Hubungi via WhatsApp
                              </a>
                            </Button>
                          )}
                          <WholesaleRequestDialog
                            umkmList={allUmkms}
                            initialUmkmId={item.id}
                            initialQty={item.wholesaleInfo.minOrder}
                            initialUnit={item.wholesaleInfo.minOrderUnit}
                            trigger={
                              <Button variant="outline" size="sm" className="gap-2 font-semibold">
                                <ShoppingBag className="size-4" /> Formulir Pesan Kulakan
                              </Button>
                            }
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Seksi Produk Tambahan (Jika UMKM Memiliki Lebih Dari 1 Produk) */}
            {item.extraProducts && item.extraProducts.length > 0 && (
              <section className="py-12 border-b border-border/50 bg-muted/15">
                <div className="mx-auto max-w-6xl px-5 sm:px-6">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="font-display text-xs font-extrabold uppercase tracking-[0.2em] text-primary">
                        Varian & Produk Lainnya
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
                        Produk Lain dari {item.name}
                      </h2>
                    </div>
                  </div>
                  <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {item.extraProducts.map((prod) => {
                      const stockLabel =
                        prod.stockStatus === "preorder"
                          ? "Pre-Order"
                          : prod.stockStatus === "limited"
                            ? "Stok Terbatas"
                            : prod.stockStatus === "out_of_stock"
                              ? "Stok Habis"
                              : "Stok Siap";
                      const stockClass =
                        prod.stockStatus === "preorder"
                          ? "bg-amber-500/15 text-amber-800 border-amber-500/30"
                          : prod.stockStatus === "limited"
                            ? "bg-orange-500/15 text-orange-800 border-orange-500/30"
                            : prod.stockStatus === "out_of_stock"
                              ? "bg-destructive/15 text-destructive border-destructive/30"
                              : "bg-emerald-500/15 text-emerald-700 border-emerald-500/30";
                      const waLink = item.whatsapp
                        ? buildCustomWaUrl(
                            item.whatsapp,
                            `Halo ${item.owner || "Pengelola"}, saya tertarik dengan produk "${prod.name}" dari ${item.name}. Mohon info stok dan pemesanannya.`,
                          )
                        : null;

                      return (
                        <div
                          key={prod.id}
                          className="flex flex-col justify-between overflow-hidden rounded-3xl border border-border bg-card shadow-clay"
                        >
                          <div>
                            {prod.image && (
                              <div className="aspect-[16/10] w-full overflow-hidden bg-muted">
                                <img
                                  src={prod.image}
                                  alt={prod.name}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              </div>
                            )}
                            <div className="p-5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className={cn(
                                    "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                                    stockClass,
                                  )}
                                >
                                  {stockLabel}
                                  {typeof prod.stockQuantity === "number" && prod.stockQuantity > 0
                                    ? ` (${prod.stockQuantity}${prod.unit ? ` ${prod.unit}` : ""})`
                                    : ""}
                                </span>
                              </div>
                              <h3 className="mt-3 font-display text-lg font-extrabold text-foreground">
                                {prod.name}
                              </h3>
                              <p className="mt-1 text-base font-extrabold text-primary">
                                {prod.price}
                                {prod.unit ? (
                                  <span className="text-xs font-semibold text-muted-foreground"> / {prod.unit}</span>
                                ) : null}
                              </p>
                              {prod.description && (
                                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                  {prod.description}
                                </p>
                              )}
                              {(prod.wholesalePrice || prod.wholesaleMinOrder) && (
                                <div className="mt-3 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-xs">
                                  <span className="font-bold text-primary">Harga Grosir: </span>
                                  <span className="font-semibold text-foreground">
                                    {prod.wholesalePrice || "-"}
                                  </span>
                                  {prod.wholesaleMinOrder && (
                                    <span className="text-muted-foreground"> ({prod.wholesaleMinOrder})</span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 border-t border-border/60 px-5 py-3.5">
                            {waLink && (
                              <Button
                                asChild
                                size="sm"
                                variant="default"
                                className="flex-1 gap-1.5 rounded-xl bg-emerald-600 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                              >
                                <a href={waLink} target="_blank" rel="noreferrer">
                                  <MessageCircle className="size-3.5" /> Tanya via WA
                                </a>
                              </Button>
                            )}
                            <WholesaleRequestDialog
                              umkmList={allUmkms}
                              initialUmkmId={item.id}
                              initialProductName={`${prod.name} (${item.name})`}
                              {...(prod.unit ? { initialUnit: prod.unit } : {})}
                              trigger={
                                <Button size="sm" variant="outline" className="flex-1 gap-1.5 text-xs font-semibold">
                                  <ShoppingBag className="size-3.5" /> Pesan Grosir
                                </Button>
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* Seksi Cerita Produk & Profil Pengrajin */}
            <section className="bg-card py-14">
              <div className="mx-auto max-w-6xl px-5 sm:px-6">
                <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
                  <div>
                    <p className="font-display text-xs font-bold uppercase text-primary">Tentang Produk</p>
                    <h2 className="mt-2 font-display text-3xl font-extrabold text-foreground">Cerita & Proses Produk</h2>
                    {item.description && (
                      <p className="mt-5 leading-relaxed text-muted-foreground text-base">{item.description}</p>
                    )}
                    <div className="mt-6 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-border/70 bg-background p-4">
                        <p className="text-xs font-bold text-muted-foreground">Produk Utama</p>
                        <p className="mt-1 font-semibold text-foreground">{item.product}</p>
                      </div>
                      {item.price && (
                        <div className="rounded-2xl border border-border/70 bg-background p-4">
                          <p className="text-xs font-bold text-muted-foreground">Harga Eceran</p>
                          <p className="mt-1 font-semibold text-primary">{item.price}</p>
                        </div>
                      )}
                      <div className="rounded-2xl border border-border/70 bg-background p-4">
                        <p className="text-xs font-bold text-muted-foreground">Pemilik / Pengelola</p>
                        <p className="mt-1 font-semibold text-foreground">{item.owner}</p>
                      </div>
                      <div className="rounded-2xl border border-border/70 bg-background p-4">
                        <p className="text-xs font-bold text-muted-foreground">Kategori Usaha</p>
                        <p className="mt-1 font-semibold text-foreground">{item.category}</p>
                      </div>
                    </div>

                    {item.facts && item.facts.length > 0 && (() => {
                      const uniqueHighlights = item.facts.filter((f) =>
                        f.label.toLowerCase().includes("keunggulan"),
                      );
                      const generalFacts = item.facts.filter(
                        (f) => !f.label.toLowerCase().includes("keunggulan"),
                      );

                      return (
                        <div className="mt-8 space-y-4">
                          <h3 className="font-display text-lg font-bold text-foreground">
                            Keunggulan &amp; Karakteristik
                          </h3>

                          {uniqueHighlights.length > 0 && (
                            <div className="grid gap-3 sm:grid-cols-2">
                              {uniqueHighlights.map((fact) => (
                                <div
                                  key={fact.label}
                                  className="rounded-2xl border border-primary/25 bg-primary/[0.05] p-4 shadow-sm"
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="grid size-7 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                                      <Sparkles className="size-3.5" />
                                    </span>
                                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
                                      {fact.label}
                                    </span>
                                  </div>
                                  <p className="mt-2.5 text-sm font-medium leading-relaxed text-foreground">
                                    {fact.value}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}

                          {generalFacts.length > 0 && (
                            <div className="space-y-2.5">
                              {generalFacts.map((fact) => (
                                <div
                                  key={fact.label}
                                  className="grid gap-2 rounded-2xl border border-border bg-background p-4 sm:grid-cols-[1fr_1.4fr] sm:items-center"
                                >
                                  <p className="text-sm font-bold text-foreground">{fact.label}</p>
                                  <p className="text-sm text-muted-foreground">{fact.value}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Kartu Kontak & Pembelian Langsung (Senior-Friendly, Jelas, Tanpa Friksi) */}
                  <div className="space-y-6">
                    <div className="rounded-[2rem] border border-border bg-background p-6 shadow-clay sm:p-7">
                      <div className="flex items-center gap-3">
                        <span className="grid size-12 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600">
                          <MessageCircle className="size-6" />
                        </span>
                        <div>
                          <p className="font-display text-xs font-bold uppercase text-primary">Pusat Informasi & Pemesanan</p>
                          <h3 className="font-display text-xl font-bold text-foreground">Hubungi Pengelola Langsung</h3>
                        </div>
                      </div>

                      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                        Ingin membeli eceran, tanya stok hari ini, atau pesan untuk oleh-oleh? Pengelola {item.name} siap melayani Anda lewat WhatsApp atau kunjungan langsung.
                      </p>

                      <div className="mt-6 space-y-3">
                        {item.whatsapp && (
                          <Button
                            asChild
                            variant="default"
                            size="lg"
                            className="w-full gap-2 rounded-2xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm text-base h-12"
                          >
                            <a
                              href={`${item.whatsapp}&text=${encodeURIComponent(`Halo ${item.owner || "Pengelola"}, saya tertarik dengan produk ${item.product || item.name}. Apakah stoknya masih tersedia?`)}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <MessageCircle className="size-5" /> Chat via WhatsApp
                            </a>
                          </Button>
                        )}

                        {item.mapsUrl && (
                          <Button asChild variant="outline" size="default" className="w-full gap-2 font-semibold">
                            <a href={item.mapsUrl} target="_blank" rel="noreferrer">
                              <MapPin className="size-4 text-primary" /> Buka Lokasi di Google Maps
                            </a>
                          </Button>
                        )}
                      </div>

                      {item.socialLinks && item.socialLinks.length > 0 && (
                        <div className="mt-5 border-t border-border pt-4 space-y-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            Media Sosial &amp; Toko Online
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {item.socialLinks.map((soc, idx) => {
                              const isUrl = /^https?:\/\//i.test(soc.value.trim());
                              return isUrl ? (
                                <a
                                  key={`${soc.platform}-${idx}`}
                                  href={soc.value.trim()}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
                                >
                                  <span>{soc.platform}</span>
                                </a>
                              ) : (
                                <span
                                  key={`${soc.platform}-${idx}`}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-foreground"
                                >
                                  <strong className="font-bold text-primary">{soc.platform}:</strong> {soc.value}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="mt-6 border-t border-border pt-4 text-xs text-muted-foreground space-y-2">
                        <p className="flex items-center gap-2">
                          <Check className="size-3.5 text-primary shrink-0" />
                          <span>Produk asli produksi warga Desa Klepu, Kec. Sooko</span>
                        </p>
                        <p className="flex items-center gap-2">
                          <Check className="size-3.5 text-primary shrink-0" />
                          <span>Bisa kirim ke luar kota atau beli langsung di tempat</span>
                        </p>
                      </div>
                    </div>

                    {/* Ajakan Halus ke Tab Kemitraan */}
                    <div className="rounded-2xl border border-primary/25 bg-primary/[0.04] p-5 shadow-sm">
                      <p className="font-display text-sm font-bold text-foreground">Tertarik Kerjasama atau Membantu Usaha Ini?</p>
                      <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                        Desa Klepu membuka peluang kerjasama modal, bantuan alat produksi, maupun kemitraan pemasaran untuk {item.name}.
                      </p>
                      <button
                        type="button"
                        onClick={() => switchTab("kemitraan")}
                        className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                      >
                        Lihat Rencana Kerjasama Usaha <ArrowRight className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Galeri Foto Produk */}
            {item.photos && item.photos.length > 0 && (
              <section className="bg-background py-14">
                <div className="mx-auto max-w-6xl px-5 sm:px-6">
                  <p className="font-display text-xs font-bold uppercase text-primary">Galeri Foto</p>
                  <h2 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">Foto Produk & Aktivitas {item.name}</h2>
                  <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">Dokumentasi kemasan, bahan baku, dan pengolahan {item.name}.</p>
                  <div className="mt-8 grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                    {item.photos.map((photoUrl, index) => (
                      <div key={index} className="overflow-hidden rounded-2xl border border-border shadow-clay">
                        <img
                          src={photoUrl}
                          alt={`${item.name} foto ${index + 1}`}
                          className="aspect-[4/3] w-full object-cover transition-transform duration-300 hover:scale-105"
                          loading="lazy"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Video Produk */}
            {item.videos && item.videos.length > 0 && (
              <section className="bg-card py-14">
                <div className="mx-auto max-w-6xl px-5 sm:px-6">
                  <p className="font-display text-xs font-bold uppercase text-primary">Video</p>
                  <h2 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">Video {item.name}</h2>
                  <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">Dokumentasi produk dan proses pembuatan {item.name}.</p>
                  <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {item.videos.map((video, index) => (
                      <LazyVideo
                        key={video.src}
                        src={video.src}
                        poster={video.poster}
                        className="aspect-[3/4] w-full rounded-2xl border border-border bg-muted object-cover shadow-clay"
                        aria-label={`Video ${item.name} ${index + 1}`}
                      />
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Sasaran Pembeli & Tempat Jual */}
            <section className="bg-secondary/30 py-14">
              <div className="mx-auto max-w-6xl px-5 sm:px-6">
                <div className="rounded-[1.75rem] border border-border bg-card p-6 shadow-clay sm:p-8">
                  <p className="font-display text-xs font-bold uppercase text-primary">Sasaran Pembeli & Tempat Jual</p>
                  <h2 className="mt-2 font-display text-3xl font-extrabold">Konsumen Utama & Tempat Penjualan</h2>
                  <p className="mt-3 max-w-3xl leading-relaxed text-muted-foreground">{item.market}</p>
                  {item.marketTargets && item.marketTargets.length > 0 && (
                    <div className="mt-6 grid gap-3 sm:grid-cols-2">
                      {item.marketTargets.map((target) => (
                        <div key={target} className="flex items-start gap-3 rounded-2xl bg-background p-4 border border-border/60">
                          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                            <Target className="size-5" />
                          </div>
                          <p className="text-sm font-semibold leading-relaxed">{target}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {item.marketNote && <p className="mt-5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{item.marketNote}</p>}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: PELUANG & KERJASAMA USAHA (Kemitraan & Modal)      */}
        {/* ======================================================== */}
        {activeTab === "kemitraan" && (
          <div className="divide-y divide-border/80">
            {/* Rencana Kemitraan & Modal */}
            <section className="bg-card py-14">
              <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-6 lg:grid-cols-[1.15fr_0.85fr]">
                <div>
                  <p className="font-display text-xs font-bold uppercase text-primary">Rencana Kerjasama</p>
                  <h2 className="mt-2 font-display text-3xl font-extrabold">Pengembangan Usaha {item.name}</h2>
                  <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground text-base">
                    Desa Klepu membuka peluang kemitraan bagi masyarakat, pemodal lokal, maupun pengusaha yang ingin ikut membesarkan usaha {item.name}. Kerjasama dapat berupa penambahan alat, modal bahan baku, maupun jaringan penjualan.
                  </p>

                  {item.operations && item.operations.length > 0 && (
                    <div className="mt-8">
                      <h3 className="font-display text-xl font-bold">Kondisi Alat & Bahan Baku Saat Ini</h3>
                      <div className="mt-4 space-y-3">
                        {item.operations.map((fact) => (
                          <div key={fact.label} className="grid gap-2 rounded-2xl border border-border bg-background p-4 sm:grid-cols-[1fr_1.4fr] sm:items-center">
                            <p className="text-sm font-bold text-foreground">{fact.label}</p>
                            <p className="text-sm text-muted-foreground">{fact.value}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {item.potentials && item.potentials.length > 0 && (
                    <div className="mt-8">
                      <h3 className="font-display text-xl font-bold">Potensi Desa Klepu yang Menopang</h3>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {item.potentials.map((potential) => (
                          <div key={potential} className="flex items-start gap-3 rounded-2xl border border-border bg-secondary p-4">
                            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-background text-primary">
                              <Sprout className="size-5" />
                            </div>
                            <p className="text-sm font-semibold leading-relaxed text-secondary-foreground">{potential}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Sidebar Kebutuhan Biaya */}
                <aside>
                  <div className="sticky top-32 overflow-hidden rounded-[2rem] bg-background shadow-clay border border-border">
                    <div className="bg-primary px-6 py-5 text-primary-foreground">
                      <p className="font-display text-xl font-bold">Rencana Kerjasama Modal</p>
                      <p className="mt-1 text-xs text-primary-foreground/75">Perkiraan Kebutuhan Dana Pengembangan</p>
                    </div>
                    <div className="p-6">
                      <p className="text-xs font-bold uppercase text-muted-foreground">Perkiraan Kebutuhan Biaya</p>
                      <p className="mt-1 font-display text-4xl font-extrabold text-primary">{item.investment}</p>
                      <div className="mt-6 border-t border-border pt-5">
                        <p className="text-sm font-bold">Rencana Penggunaan Dana:</p>
                        <ul className="mt-3 space-y-2">
                          {item.investmentUse.map((use) => (
                            <li key={use} className="flex gap-2 text-sm text-muted-foreground">
                              <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                              {use}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="mt-7">
                        <AjukanMinatDialog
                          umkmId={item.id}
                          umkmName={item.name}
                          umkmWhatsapp={item.whatsapp}
                          defaultNominal={item.investment}
                        />
                      </div>
                      {(item.whatsapp || item.mapsUrl) && (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          {item.whatsapp && (
                            <Button asChild variant="outline" size="sm">
                              <a href={item.whatsapp} target="_blank" rel="noreferrer">
                                <MessageCircle className="size-4" /> WhatsApp
                              </a>
                            </Button>
                          )}
                          {item.mapsUrl && (
                            <Button asChild variant="outline" size="sm">
                              <a href={item.mapsUrl} target="_blank" rel="noreferrer">
                                <MapPin className="size-4" /> Lokasi
                              </a>
                            </Button>
                          )}
                        </div>
                      )}
                      <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
                        Perkiraan biaya di atas dapat dibicarakan bersama pemilik usaha secara kekeluargaan.
                      </p>
                    </div>
                  </div>
                </aside>
              </div>
            </section>

            {/* Asesmen & Skor Kesiapan Usaha */}
            <section className="bg-secondary/30 py-14">
              <div className="mx-auto max-w-6xl px-5 sm:px-6">
                <div className="mb-8">
                  <p className="font-display text-xs font-bold uppercase tracking-wider text-primary">Kesiapan Usaha Desa</p>
                  <h2 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl text-foreground">Tingkat Kesiapan Usaha</h2>
                  <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
                    Penilaian kesiapan usaha {item.name} mencakup: ketersediaan bahan baku di desa, minat pasar, kemudahan pengiriman, pembukuan, serta peralatan produksi.
                  </p>
                </div>
                <InvestmentScoreCard score={item.score} />
              </div>
            </section>

            {/* Simulasi Balik Modal & Keuntungan */}
            {item.roiSimulation && (
              <section className="bg-card py-14">
                <div className="mx-auto max-w-6xl px-5 sm:px-6">
                  <div className="rounded-[1.75rem] border border-border bg-background p-6 shadow-clay sm:p-8">
                    <p className="font-display text-xs font-bold uppercase text-primary">Perkiraan Hasil Usaha</p>
                    <h2 className="mt-2 font-display text-3xl font-extrabold">Gambaran Balik Modal & Keuntungan</h2>
                    <div className="mt-6 grid gap-4 sm:grid-cols-2">
                      <div className="rounded-2xl bg-primary p-6 text-primary-foreground shadow-clay-dark">
                        <div className="grid size-10 place-items-center rounded-xl bg-primary-foreground/15">
                          <TrendingUp className="size-5" />
                        </div>
                        <p className="mt-4 text-xs font-bold uppercase text-primary-foreground/70">Perkiraan Untung (ROI)</p>
                        <p className="mt-1 font-display text-4xl font-extrabold">{item.roiSimulation.roi}</p>
                      </div>
                      <div className="rounded-2xl bg-secondary p-6">
                        <div className="grid size-10 place-items-center rounded-xl bg-background text-primary">
                          <Clock className="size-5" />
                        </div>
                        <p className="mt-4 text-xs font-bold uppercase text-muted-foreground">Perkiraan Balik Modal</p>
                        <p className="mt-1 font-display text-4xl font-extrabold text-primary">{item.roiSimulation.payback}</p>
                      </div>
                    </div>
                    <p className="mt-5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{item.roiSimulation.basis}</p>
                    <p className="mt-3 max-w-3xl text-xs leading-relaxed text-muted-foreground">
                      Angka di atas merupakan perkiraan awal untuk gambaran usaha, bukan janji keuntungan pasti. Pembagian hasil disepakati bersama pengelola usaha sesuai hasil penjualan nyata.
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Tantangan & Solusi */}
            <section className="bg-secondary/30 py-14">
              <div className="mx-auto max-w-6xl px-5 sm:px-6">
                <div className="grid gap-6 lg:grid-cols-3">
                  <InfoList title="Tantangan Saat Ini" icon={<CircleAlert />} items={item.risks} tone="caution" />
                  <InfoList title="Solusi yang Dijalankan" icon={<Target />} items={item.mitigations} tone="green" />
                  <InfoList title="Rencana Langkah Selanjutnya" icon={<Check />} items={item.prerequisites} tone="neutral" />
                </div>
              </div>
            </section>

            {/* Peluang Pengembangan Produk */}
            <section className="bg-card py-14">
              <div className="mx-auto max-w-6xl px-5 sm:px-6">
                <p className="font-display text-xs font-bold uppercase text-primary">Peluang Produk</p>
                <h2 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">Peluang Pengembangan {item.product}</h2>
                <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">{item.opportunityContext}</p>
                <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {item.opportunities.map((opportunity) => (
                    <div
                      key={opportunity.name}
                      className={`relative flex flex-col rounded-2xl border p-5 shadow-clay ${opportunity.recommended ? "border-primary bg-secondary" : "border-border bg-background"}`}
                    >
                      {opportunity.recommended && (
                        <span className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">
                          <Sparkles className="size-3.5" /> Direkomendasikan
                        </span>
                      )}
                      <p className="font-display text-lg font-bold leading-tight">{opportunity.name}</p>
                      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{opportunity.detail}</p>
                      {opportunity.recommendedReason && (
                        <p className="mt-3 text-xs font-semibold leading-relaxed text-primary">{opportunity.recommendedReason}</p>
                      )}
                      <p className="mt-5 font-display text-lg font-extrabold text-primary">{opportunity.investment}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-10">
                  <h3 className="font-display text-2xl font-extrabold">Perbandingan Kebutuhan Modal</h3>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">Porsi modal usaha inti dibanding tiap peluang pengembangan.</p>
                  <div className="mt-5">
                    <InvestmentPie
                      slices={[
                        { label: `${item.name} (usaha inti)`, value: item.investment, highlight: true },
                        ...item.opportunities.map((opportunity) => ({ label: opportunity.name, value: opportunity.investment })),
                      ]}
                      caption="Nilai memakai titik tengah kisaran modal dalam juta rupiah dan bersifat indikatif."
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Tim Pengelola & Penguatan Desa */}
            {(item.roles || item.gaps || typeof item.priorityRank === "number") && (
              <section className="bg-secondary/30 py-14">
                <div className="mx-auto max-w-6xl px-5 sm:px-6">
                  {typeof item.priorityRank === "number" && item.priorityTotal && (
                    <div className="mb-6 rounded-[1.75rem] bg-primary p-6 text-primary-foreground shadow-clay-dark sm:p-8">
                      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase text-primary-foreground/70">Urutan Pengembangan Desa</p>
                          <p className="mt-2 font-display text-2xl font-bold">Prioritas {item.priorityRank} dari {item.priorityTotal} peluang desa</p>
                          <p className="mt-2 max-w-2xl leading-relaxed text-primary-foreground/85">{item.prioritySummary}</p>
                        </div>
                        <div className="flex items-baseline gap-1 rounded-2xl bg-primary-foreground/10 px-6 py-4 text-primary-foreground">
                          <span className="font-display text-6xl font-extrabold">{item.priorityRank}</span>
                          <span className="text-2xl font-semibold opacity-75">/</span>
                          <span className="text-2xl font-semibold opacity-75">{item.priorityTotal}</span>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="grid gap-6 lg:grid-cols-2">
                    {item.roles && item.roles.length > 0 && (
                      <div className="rounded-[1.75rem] border border-border bg-card p-6 shadow-clay">
                        <div className="grid size-10 place-items-center rounded-xl bg-secondary text-primary"><Users /></div>
                        <h2 className="mt-4 font-display text-xl font-bold">Siapa yang Menjalankan</h2>
                        <div className="mt-4 space-y-3">
                          {item.roles.map((role) => (
                            <div key={role.label} className="rounded-2xl bg-background p-4 border border-border/60">
                              <p className="text-sm font-bold">{role.label}</p>
                              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{role.value}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {item.gaps && item.gaps.length > 0 && (
                      <div className="rounded-[1.75rem] border border-border bg-card p-6 shadow-clay">
                        <div className="grid size-10 place-items-center rounded-xl bg-muted text-foreground"><ListChecks /></div>
                        <h2 className="mt-4 font-display text-xl font-bold">Penguatan Berikutnya</h2>
                        <ul className="mt-4 space-y-3">
                          {item.gaps.map((gap) => (
                            <li key={gap} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                              {gap}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        {/* Lanjut Menjelajah (UMKM Lainnya) - Selalu Ditampilkan */}
        <section className="bg-secondary/55">
          <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="font-display text-xs font-bold uppercase text-primary">UMKM lainnya</p>
                <h2 className="mt-1 font-display text-3xl font-extrabold">Lanjut menjelajah</h2>
              </div>
              <Link to="/" hash="umkm" className="hidden text-sm font-bold text-primary sm:block">
                Lihat semua →
              </Link>
            </div>
            <div className="mt-7 grid gap-4 sm:grid-cols-3">
              {related.map((candidate) => (
                <Link
                  key={candidate.id}
                  to="/umkm/$slug"
                  params={{ slug: candidate.slug }}
                  className="flex items-center gap-4 rounded-2xl bg-card p-3 transition-transform hover:-translate-y-1 shadow-sm"
                >
                  <img
                    src={candidate.image}
                    alt=""
                    width={96}
                    height={96}
                    loading="lazy"
                    className="size-20 rounded-xl object-cover"
                  />
                  <div>
                    <p className="font-display text-lg font-bold leading-tight">{candidate.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {candidate.category} · {candidate.price || candidate.investment}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function InfoList({ title, icon, items, tone }: { title: string; icon: React.ReactNode; items: string[]; tone: "caution" | "green" | "neutral" }) {
  const toneClass = tone === "caution" ? "bg-caution-soft text-caution" : tone === "green" ? "bg-secondary text-primary" : "bg-muted text-foreground";
  return <div className="rounded-[1.75rem] border border-border bg-card p-6"><div className={`grid size-10 place-items-center rounded-xl ${toneClass}`}>{icon}</div><h2 className="mt-4 font-display text-xl font-bold">{title}</h2><ul className="mt-4 space-y-3">{items.map((item) => <li key={item} className="flex gap-2 text-sm leading-relaxed text-muted-foreground"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />{item}</li>)}</ul></div>;
}

function UmkmNotFound() {
  return <div className="min-h-screen bg-background"><SiteHeader /><main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-6 text-center"><p className="font-display text-7xl font-extrabold text-primary">404</p><h1 className="mt-3 font-display text-3xl font-bold">UMKM belum ditemukan</h1><p className="mt-3 text-muted-foreground">Profil ini belum tersedia atau alamatnya telah berubah.</p><Button asChild variant="clay" className="mt-7"><Link to="/" hash="umkm">Kembali ke daftar</Link></Button></main><SiteFooter /></div>;
}