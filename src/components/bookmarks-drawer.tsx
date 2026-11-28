import * as React from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bookmark, Copy, MessageCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useBookmarks } from "@/lib/bookmarks";
import { fetchUmkmList } from "@/lib/umkm.functions";
import { buildCustomWaUrl } from "@/lib/contact-utils";

export function BookmarksDrawer() {
  const { slugs, count, removeBookmark, clearBookmarks } = useBookmarks();
  const [open, setOpen] = React.useState(false);

  const { data: allUmkms = [], isLoading } = useQuery({
    queryKey: ["umkm-list"],
    queryFn: () => fetchUmkmList(),
    enabled: open && count > 0,
  });

  const savedUmkms = React.useMemo(
    () => allUmkms.filter((item) => slugs.includes(item.slug)),
    [allUmkms, slugs],
  );

  const summaryMessage = React.useMemo(() => {
    const names = savedUmkms.map((u, idx) => `${idx + 1}. ${u.name} (${u.product})`).join("\n");
    return `Halo Pengurus Desa Klepu, saya tertarik dengan daftar UMKM berikut:\n${names}\n\nBoleh dibantu informasi lebih lanjut?`;
  }, [savedUmkms]);

  const firstWaLink = React.useMemo(() => {
    const firstWithWa = savedUmkms.find((u) => Boolean(u.whatsapp));
    return buildCustomWaUrl(firstWithWa?.whatsapp, summaryMessage);
  }, [savedUmkms, summaryMessage]);

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryMessage);
      toast.success("Daftar UMKM tersimpan disalin!", {
        description: "Anda dapat langsung menempelkannya di WhatsApp atau email.",
      });
    } catch {
      toast.error("Gagal menyalin daftar");
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 rounded-full font-semibold">
          <Bookmark className="size-4 text-primary" />
          <span>Tersimpan</span>
          {count > 0 && (
            <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold leading-none text-primary-foreground">
              {count}
            </span>
          )}
        </Button>
      </SheetTrigger>

      <SheetContent side="right" className="flex w-full max-w-sm flex-col">
        <SheetHeader className="text-left">
          <SheetTitle className="font-display text-xl font-bold">UMKM Tersimpan ({count})</SheetTitle>
          <SheetDescription className="text-xs">
            Daftar usaha yang Anda tandai di perangkat ini untuk dipelajari atau ditanyakan nanti.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 flex-1 overflow-y-auto pr-1">
          {count === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
              Belum ada UMKM yang disimpan. Tekan tombol <strong>Simpan</strong> pada kartu atau halaman UMKM untuk menambahkannya di sini.
            </div>
          ) : isLoading ? (
            <p className="py-6 text-center text-xs text-muted-foreground">Memuat daftar UMKM tersimpan...</p>
          ) : savedUmkms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-center text-xs text-muted-foreground">
              UMKM yang disimpan tidak lagi aktif.{" "}
              <button type="button" onClick={clearBookmarks} className="font-semibold text-primary underline">
                Bersihkan daftar
              </button>
            </div>
          ) : (
            <ul className="space-y-3">
              {savedUmkms.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-2.5 shadow-sm"
                >
                  <SheetClose asChild>
                    <Link
                      to="/umkm/$slug"
                      params={{ slug: item.slug }}
                      className="flex min-w-0 flex-1 items-center gap-3"
                    >
                      <img
                        src={item.image}
                        alt={item.imageAlt}
                        className="size-14 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-foreground">{item.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{item.category}</p>
                        <p className="mt-0.5 text-xs font-bold text-primary">{item.price ?? item.investment}</p>
                      </div>
                    </Link>
                  </SheetClose>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeBookmark(item.slug)}
                    aria-label={`Hapus ${item.name} dari simpanan`}
                    className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {savedUmkms.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-border pt-4">
            {firstWaLink ? (
              <Button asChild variant="clay" size="default" className="w-full font-bold">
                <a href={firstWaLink} target="_blank" rel="noreferrer">
                  <MessageCircle className="size-4" /> Tanyakan Semua via WhatsApp
                </a>
              </Button>
            ) : (
              <Button type="button" variant="clay" size="default" onClick={handleCopySummary} className="w-full font-bold">
                <Copy className="size-4" /> Salin Daftar UMKM
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearBookmarks}
              className="w-full text-xs text-muted-foreground hover:text-destructive"
            >
              Kosongkan Daftar Simpanan
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

