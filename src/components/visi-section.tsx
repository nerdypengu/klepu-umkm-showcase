import { Highlight } from "@/components/highlight";
import { Reveal } from "@/components/reveal";

const steps = [
  {
    title: "Usaha warga sudah berjalan",
    detail: "Bukan sekadar rencana di atas kertas—pengrajin sudah rutin berproduksi dan menjual produknya di sekitar Ponorogo.",
  },
  {
    title: "Siap eceran, kulakan & titip jual",
    detail: "Melayani pembelian satuan, pesanan partai besar untuk toko oleh-oleh, hingga pengiriman rutin tiap minggu.",
  },
  {
    title: "Rencana modal terbuka & jelas",
    detail: "Setiap kebutuhan pembelian alat, bahan baku, atau kemasan dijelaskan secara terbuka sebelum Anda memutuskan membantu.",
  },
  {
    title: "Langsung bersama pengelola desa",
    detail: "Komunikasi mudah dan kekeluargaan—langsung dengan pemilik usaha yang didampingi pengurus Desa Klepu.",
  },
];

export function VisiSection() {
  return (
    <section id="visi" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <Reveal>
          <div>
            <p className="font-display text-xs font-bold uppercase text-primary">Mengapa Desa Klepu?</p>
            <h2 className="mt-1 font-display text-3xl font-extrabold leading-tight sm:text-4xl">
              Usaha warga yang <Highlight>nyata dan siap tumbuh</Highlight>.
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">
              Lapak ini mempertemukan pengrajin Desa Klepu langsung dengan pembeli, pemilik toko, dan calon mitra
              usaha—mulai dari wilayah Ponorogo hingga <Highlight>menjangkau luar kota</Highlight>.
            </p>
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
