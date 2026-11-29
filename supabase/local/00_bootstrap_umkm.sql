-- ============================================================================
-- LOCAL THROWAWAY DB ONLY: Bootstrap public.umkm table + sample UMKM records
-- Runs before supabase/migration/schema.sql so local Docker DB starts clean.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.umkm (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    data JSONB NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.umkm ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read umkm" ON public.umkm;
CREATE POLICY "Public read umkm" ON public.umkm FOR SELECT USING (true);

-- Seed 2 sample UMKMs for local testing (idempotent)
INSERT INTO public.umkm (id, slug, sort_order, data)
VALUES
(
    'UMKM-KOPI-KREWENG',
    'kopi-kreweng',
    1,
    '{
      "id": "UMKM-KOPI-KREWENG",
      "slug": "kopi-kreweng",
      "name": "Kopi Kreweng Klepu",
      "owner": "Bapak Slamet",
      "category": "Kopi",
      "product": "Kopi Liberika Sangrai Kreweng 200g",
      "summary": "Kopi liberika khas lereng Wilis Desa Klepu yang disangrai tradisional memakai wajan tanah liat (kreweng).",
      "description": "Kopi liberika murni hasil kebun warga Desa Klepu dengan aroma khas nangka dan rasa gurih lembut.",
      "image": "/assets/kopi-kreweng.jpg",
      "imageAlt": "Kopi Kreweng Desa Klepu",
      "price": "Rp35.000 / 200g",
      "investment": "Rp20–35 juta",
      "activeStatus": "Aktif",
      "readiness": "Siap berkembang",
      "market": "Ponorogo, Madiun, dan kafe lokal",
      "marketTargets": [
        "Wisatawan Goa Maria dan rombongan ziarah",
        "Toko dan pusat oleh-oleh Ponorogo",
        "Reseller kopi antarkota",
        "Kafe dan kedai kopi lokal"
      ],
      "marketNote": "Permintaan rutin dari warung kopi dan toko oleh-oleh.",
      "opportunityContext": "Kapasitas sangrai manual masih terbatas; mesin sangrai kecil dapat menggandakan produksi.",
      "whatsapp": "https://wa.me/6281234567890",
      "stockInfo": {
        "status": "ready",
        "statusLabel": "Stok Siap Kirim",
        "quantity": 120,
        "unit": "pack",
        "weeklyCapacity": "150 pack / minggu",
        "leadTime": "1–2 hari kerja"
      },
      "wholesaleInfo": {
        "isAvailable": true,
        "minOrder": 10,
        "minOrderUnit": "pack",
        "pricePerUnit": 28000,
        "priceDisplay": "Rp28.000 / pack",
        "tiers": [
          { "minQty": 10, "price": 28000, "label": "10–49 pack" },
          { "minQty": 50, "price": 25000, "label": "50+ pack" }
        ],
        "packagingOptions": ["Standing pouch 200g", "Curah 1kg"],
        "notes": "Bisa kirim ke luar kota via ekspedisi kargo."
      },
      "score": {
        "market": 17,
        "finance": 15,
        "materials": 19,
        "technology": 14,
        "distribution": 16
      },
      "priorityRank": 1,
      "priorityTotal": 2,
      "prioritySummary": "Bahan baku melimpah di desa dan permintaan pasar sudah stabil.",
      "investmentUse": ["Mesin sangrai kapasitas 5kg", "Kemasan standing pouch valve", "Stok green bean musiman"],
      "facts": [
        { "label": "Berdiri sejak", "value": "2019" },
        { "label": "Kapasitas produksi", "value": "600 pack / bulan" },
        { "label": "Keunggulan proses", "value": "Disangrai pakai wajan tanah liat (kreweng) agar aroma nangka lebih keluar dan tidak pahit gosong" },
        { "label": "Keunggulan bahan baku", "value": "100% biji kopi liberika petik merah dari kebun warga lereng Wilis Desa Klepu" }
      ],
      "operations": [
        { "label": "Bahan baku utama", "value": "Biji kopi liberika kebun warga Klepu" },
        { "label": "Alat sudah dimiliki", "value": "Wajan tanah liat, grinder kecil, sealer manual" }
      ],
      "roles": [
        { "label": "Pelaksana utama", "value": "UMKM kopi bersama petani kopi Klepu" },
        { "label": "Pokdarwis Jayandaru", "value": "Promosi lewat jalur wisata desa" },
        { "label": "BUMDes / Pemerintah Desa", "value": "Pengadaan mesin bersama dan fasilitasi" }
      ],
      "gaps": [
        "Perhitungan HPP per kemasan",
        "Target penjualan historis",
        "Finalisasi dokumen izin P-IRT"
      ],
      "potentials": [
        "Suplai kopi bubuk dan roasted bean untuk kedai kopi Ponorogo",
        "Paket oleh-oleh kopi kreweng untuk tamu wisata desa"
      ],
      "risks": ["Ketergantungan cuaca saat penjemuran biji kopi"],
      "mitigations": ["Penggunaan rumah jemur plastik UV sederhana"],
      "prerequisites": ["Standarisasi ukuran gilingan dan label PIRT"],
      "opportunities": [
        {
          "name": "Kopi Drip Bag Oleh-oleh",
          "investment": "Rp10 juta",
          "detail": "Kemasan seduh praktis untuk wisatawan dan hotel.",
          "recommended": true,
          "recommendedReason": "Margin lebih tinggi dan mudah dikirim."
        }
      ],
      "roiSimulation": {
        "roi": "28–35% / tahun",
        "payback": "1,5–2 tahun",
        "basis": "Berdasarkan estimasi penjualan 800 pack/bulan setelah penambahan alat."
      }
    }'::jsonb
),
(
    'UMKM-HERBAL-KELOR',
    'herbal-kelor-secang',
    2,
    '{
      "id": "UMKM-HERBAL-KELOR",
      "slug": "herbal-kelor-secang",
      "name": "Herbal Kelor & Secang Klepu",
      "owner": "Ibu Sulastri",
      "category": "Herbal",
      "product": "Wedang Celup Kelor Secang (10 kantong)",
      "summary": "Minuman herbal hangat dari daun kelor organik dan serutan kayu secang pekarangan warga Desa Klepu.",
      "description": "Diproses higienis tanpa pengawet, cocok untuk minuman keluarga dan oleh-oleh khas pedesaan.",
      "image": "/assets/secangkir.jpg",
      "imageAlt": "Minuman Herbal Kelor Secang Desa Klepu",
      "price": "Rp22.000 / box",
      "investment": "Rp12–20 juta",
      "activeStatus": "Aktif",
      "readiness": "Prospektif",
      "market": "Ponorogo dan komunitas hidup sehat",
      "marketTargets": [
        "Keluarga dan komunitas gaya hidup sehat",
        "Toko oleh-oleh dan apotek herbal Ponorogo",
        "Pemesan bingkisan dan acara instansi"
      ],
      "marketNote": "Banyak dibeli untuk oleh-oleh dan bingkisan acara.",
      "opportunityContext": "Perlu pengering bahan higienis (dehydrator) agar warna dan aroma stabil sepanjang musim hujan.",
      "whatsapp": "https://wa.me/6281234567891",
      "stockInfo": {
        "status": "ready",
        "statusLabel": "Stok Tersedia",
        "quantity": 85,
        "unit": "box",
        "weeklyCapacity": "100 box / minggu",
        "leadTime": "1–2 hari kerja"
      },
      "wholesaleInfo": {
        "isAvailable": true,
        "minOrder": 12,
        "minOrderUnit": "box",
        "pricePerUnit": 18000,
        "priceDisplay": "Rp18.000 / box",
        "tiers": [
          { "minQty": 12, "price": 18000, "label": "12–49 box" },
          { "minQty": 50, "price": 16500, "label": "50+ box" }
        ],
        "packagingOptions": ["Box isi 10 celup", "Pouch ekonomis"],
        "notes": "Tersedia sampel gratis untuk toko oleh-oleh."
      },
      "score": {
        "market": 15,
        "finance": 14,
        "materials": 18,
        "technology": 13,
        "distribution": 15
      },
      "priorityRank": 2,
      "priorityTotal": 2,
      "prioritySummary": "Bahan baku sangat melimpah di pekarangan warga dengan modal awal terjangkau.",
      "investmentUse": ["Mesin pengering dehydrator", "Cetak kemasan box food-grade"],
      "facts": [
        { "label": "Berdiri sejak", "value": "2021" },
        { "label": "Kapasitas produksi", "value": "400 box / bulan" },
        { "label": "Keunggulan bahan baku", "value": "Daun kelor organik & serutan kayu secang segar langsung dari pekarangan warga tanpa pengawet" },
        { "label": "Keunggulan penyajian", "value": "Dikemas dalam kantong celup higienis, praktis diseduh hangat untuk keluarga & oleh-oleh" }
      ],
      "operations": [
        { "label": "Bahan baku utama", "value": "Daun kelor dan kayu secang lokal" },
        { "label": "Alat sudah dimiliki", "value": "Perajang manual, oven rumahan" }
      ],
      "roles": [
        { "label": "Pelaksana utama", "value": "Kelompok pengrajin herbal ibu-ibu Desa Klepu" },
        { "label": "Mitra pemasaran", "value": "Distribusi ke toko oleh-oleh & reseller kota" }
      ],
      "gaps": [
        "Pengering bahan higienis saat musim hujan",
        "Standar desain kemasan box cetak"
      ],
      "potentials": [
        "Pengembangan varian jahe merah & serai celup",
        "Paket hampers kesehatan untuk instansi & hari raya"
      ],
      "risks": ["Pengeringan lambat saat musim penghujan"],
      "mitigations": ["Pengadaan lemari pengering listrik rendah daya"],
      "prerequisites": ["Pembaruan izin PIRT dan sertifikasi halal"],
      "opportunities": [
        {
          "name": "Paket Hampers Sehat Desa",
          "investment": "Rp8 juta",
          "detail": "Bundling wedang herbal + kopi untuk instansi dan hari raya.",
          "recommended": true,
          "recommendedReason": "Permintaan musiman tinggi saat Lebaran dan acara dinas."
        }
      ],
      "roiSimulation": {
        "roi": "24–30% / tahun",
        "payback": "1–1,5 tahun",
        "basis": "Estimasi produksi stabil 500 box/bulan."
      }
    }'::jsonb
)
ON CONFLICT (id) DO NOTHING;

