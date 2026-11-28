import { ClipboardList, Store, Truck } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { WholesaleRequestDialog } from "@/components/wholesale-request-dialog";
import type { Umkm } from "@/lib/umkm-data";

const channels = [
  {
    icon: ClipboardList,
    title: "Daftar Harga & Potongan",
    detail: "Tentukan produk yang diinginkan, jumlah bungkus, dan alamat kirim untuk mendapatkan potongan harga kulakan.",
  },
  {
    icon: Store,
    title: "Pasokan Toko & Titip Jual",
    detail: "Bisa bicarakan sistem titip jual (konsinyasi), bayar berkala, maupun pengiriman rutin tiap minggu untuk warung Anda.",
  },
  {
    icon: Truck,
    title: "Pesanan Jumlah Banyak",
    detail: "Ketahui minimal pembelian, lama pembuatan, jenis kemasan, dan daya tahan produk sebelum memesan.",
  },
];

export function B2bSection({ umkmList }: { umkmList: Umkm[] }) {
  return (
    <section id="grosir" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:px-6">
      <Reveal className="max-w-2xl">
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">Kulakan, Toko & Pusat Oleh-Oleh</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Kami melayani pesanan partai besar untuk toko oleh-oleh, warung kelontong, pedagang reseller, hingga konsumsi
          hajatan dan acara keluarga. Harga dan ongkos kirim disepakati langsung dengan pengelola.
        </p>
      </Reveal>

      <div className="mt-9 overflow-hidden rounded-3xl border border-border bg-card shadow-clay">
        <ul className="divide-y divide-border md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
          {channels.map(({ icon: Icon, title, detail }, index) => (
            <li key={title}>
              <Reveal delay={index * 110} className="p-6 sm:p-7">
                <Icon className="size-5 text-primary" strokeWidth={1.75} aria-hidden />
                <h3 className="mt-4 font-display text-lg font-bold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{detail}</p>
              </Reveal>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-5 border-t border-border bg-secondary/50 p-6 sm:p-7 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h3 className="font-display text-xl font-bold">Butuh pasokan produk untuk toko atau acara?</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Tuliskan produk dan jumlah yang Anda butuhkan, pengelola usaha akan segera menghubungi Anda sesuai pilihan kontak Anda.
            </p>
          </div>
          <div className="shrink-0">
            <WholesaleRequestDialog umkmList={umkmList} />
          </div>
        </div>
      </div>
    </section>
  );
}
