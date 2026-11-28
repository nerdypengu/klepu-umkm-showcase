import { Highlight } from "@/components/highlight";
import { Reveal } from "@/components/reveal";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

const steps = [
  {
    title: "Pilih Cara Kerjasama",
    detail: "Tentukan apakah Anda ingin membeli produk untuk dijual kembali (kulakan), menitipkan modal usaha, atau memesan untuk acara.",
  },
  {
    title: "Pilih Produk & UMKM",
    detail: "Buka profil usaha yang Anda minati. Anda bisa melihat ketersediaan stok, harga, dan kebutuhan usaha saat ini.",
  },
  {
    title: "Sampaikan Kebutuhan Anda",
    detail: "Tuliskan jumlah barang yang ingin dipesan atau rencana bantuan modal lewat formulir singkat tanpa biaya.",
  },
  {
    title: "Ngobrol Santai via WhatsApp",
    detail: "Pengelola usaha atau pengurus desa akan menghubungi Anda lewat WhatsApp untuk menyepakati harga dan pengiriman secara kekeluargaan.",
  },
];

export function PartnerStepsSection() {
  return (
    <section id="bermitra" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <Reveal>
        <div>
          <p className="font-display text-xs font-bold uppercase text-primary">Cara Kerjasama</p>
          <h2 className="mt-1 font-display text-3xl font-extrabold leading-tight sm:text-4xl">
            Empat langkah mudah menuju <Highlight>kerjasama nyata</Highlight>.
          </h2>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">
            Melihat profil dan bertanya sama sekali tidak mengikat Anda. Semua kesepakatan dibahas langsung bersama pengelola usaha.
          </p>
          <Button asChild variant="clay" size="lg" className="mt-6">
            <Link to="/" hash="umkm">Pilih UMKM Sekarang</Link>
          </Button>
        </div>
        </Reveal>
        <ol className="divide-y divide-border border-y border-border">
          {steps.map((step, index) => (
            <li key={step.title}>
              <Reveal delay={index * 100} className="flex gap-5 py-5">
              <span className="w-8 shrink-0 font-display text-xl font-extrabold text-primary">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <h3 className="font-display text-lg font-bold leading-snug">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.detail}</p>
              </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
