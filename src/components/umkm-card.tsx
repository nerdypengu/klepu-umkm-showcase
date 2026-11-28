import { Link } from "@tanstack/react-router";
import { ArrowRight, Bookmark } from "lucide-react";
import { toast } from "sonner";
import { FadeImage } from "@/components/fade-image";
import { useBookmarks } from "@/lib/bookmarks";
import type { Umkm } from "@/lib/umkm-data";
import { cn } from "@/lib/utils";

export function UmkmCard({ item }: { item: Umkm }) {
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const saved = isBookmarked(item.slug);

  const handleBookmarkClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const nowSaved = toggleBookmark(item.slug);
    toast.success(nowSaved ? `${item.name} disimpan` : `${item.name} dihapus dari simpanan`);
  };

  return (
    <Link
      to="/umkm/$slug"
      params={{ slug: item.slug }}
      className="group flex h-full flex-col rounded-[1.75rem] bg-card p-4 shadow-clay transition-all duration-300 hover:-translate-y-1 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
    >
      <div className="relative overflow-hidden rounded-2xl">
        <FadeImage
          src={item.image}
          alt={item.imageAlt}
          width={800}
          height={640}
          className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <button
          type="button"
          onClick={handleBookmarkClick}
          aria-label={saved ? `Hapus ${item.name} dari simpanan` : `Simpan ${item.name}`}
          aria-pressed={saved}
          className={cn(
            "absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold shadow-md backdrop-blur-sm transition-colors",
            saved
              ? "bg-primary text-primary-foreground"
              : "bg-background/90 text-foreground hover:bg-background",
          )}
        >
          <Bookmark className={cn("size-3.5", saved && "fill-current")} />
          <span>{saved ? "Tersimpan" : "Simpan"}</span>
        </button>
      </div>
      <div className="flex flex-1 flex-col p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
            {item.category}
          </span>
          <span className="text-xs font-semibold text-muted-foreground">
            {item.activeStatus}
          </span>
        </div>
        <h3 className="mt-3 font-display text-xl font-bold leading-tight transition-colors group-hover:text-primary">
          {item.name}
        </h3>
        <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground line-clamp-3">
          {item.description ?? item.summary}
        </p>
        <div className="mt-4 flex items-end justify-between gap-3 border-t border-border pt-3 text-xs">
          <span className="text-muted-foreground">
            {item.price ? "Harga" : "Kebutuhan Usaha"}<br />
            <strong className="font-display text-base text-primary">{item.price ?? item.investment}</strong>
          </span>
          <span className="inline-flex items-center gap-1 font-bold text-primary transition-colors group-hover:text-accent">
            Lihat produk <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </Link>
  );
}
