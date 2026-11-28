export type Category = "Kopi" | "Herbal" | "Makanan" | "Kerajinan" | "Kuliner";

export interface BusinessFact {
  label: string;
  value: string;
}

export interface Opportunity {
  name: string;
  investment: string;
  detail: string;
  recommended?: boolean;
  recommendedReason?: string;
}

export interface InvestmentScore {
  distribution: number;
  technology: number;
  market: number;
  finance: number;
  materials: number;
}

export interface ProductStockInfo {
  status: "ready" | "preorder" | "limited" | "out_of_stock";
  statusLabel?: string | undefined;
  quantity?: number | undefined;
  unit?: string | undefined;
  weeklyCapacity?: string | undefined;
  leadTime?: string | undefined;
  note?: string | undefined;
}

export interface WholesaleTier {
  minQty: number;
  price: number;
  label: string;
}

export interface ProductWholesaleInfo {
  isAvailable: boolean;
  minOrder: number;
  minOrderUnit: string;
  pricePerUnit: number;
  priceDisplay?: string | undefined;
  tiers?: WholesaleTier[] | undefined;
  packagingOptions?: string[] | undefined;
  notes?: string | undefined;
}

export interface Umkm {
  id: string;
  slug: string;
  name: string;
  owner: string;
  category: Category;
  product: string;
  summary: string;
  image: string;
  imageAlt: string;
  photos?: string[];
  activeStatus: string;
  readiness: string;
  investment: string;
  investmentUse: string[];
  market: string;
  marketTargets?: string[];
  marketNote?: string;
  score: InvestmentScore;
  opportunityContext: string;
  opportunities: Opportunity[];
  risks: string[];
  mitigations: string[];
  prerequisites: string[];
  facts: BusinessFact[];
  operations?: BusinessFact[];
  roles?: BusinessFact[];
  gaps?: string[];
  priorityRank?: number;
  priorityTotal?: number;
  prioritySummary?: string;
  potentials?: string[];
  roiSimulation?: { roi: string; payback: string; basis: string };
  videos?: { src: string; poster: string }[];
  description?: string;
  price?: string;
  whatsapp?: string;
  mapsUrl?: string;
  stockInfo?: ProductStockInfo;
  wholesaleInfo?: ProductWholesaleInfo;
}

export const DEFAULT_KOPI_KREWENG_STOCK: ProductStockInfo = {
  status: "ready",
  statusLabel: "Stok Siap Kirim",
  quantity: 80,
  unit: "bungkus (200g)",
  weeklyCapacity: "25–30 kg per minggu",
  leadTime: "1–2 hari kerja untuk pesanan partai besar",
  note: "Kopi sangrai wajan tanah liat (kreweng) khas Desa Klepu. Selalu disangrai segar dan siap dikirim.",
};

export const DEFAULT_KOPI_KREWENG_WHOLESALE: ProductWholesaleInfo = {
  isAvailable: true,
  minOrder: 10,
  minOrderUnit: "bungkus (200g)",
  pricePerUnit: 14000,
  priceDisplay: "Rp14.000 / bungkus (Minimal 10 bungkus)",
  tiers: [
    { minQty: 10, price: 14000, label: "Kulakan Toko & Warung (10–49 bungkus)" },
    { minQty: 50, price: 13000, label: "Partai Besar / Reseller (50 bungkus ke atas)" },
  ],
  packagingOptions: [
    "Kemasan Siap Pajang (Label Resmi Kopi Kreweng 200g untuk Toko/Oleh-oleh)",
    "Kemasan Curah / Pouch Polos (Cocok untuk Pasokan Kedai Kopi & Kafe)",
  ],
  notes: "Melayani pasokan rutin untuk toko oleh-oleh, warung kopi, dan pesanan oleh-oleh hajatan.",
};

export function enhanceUmkmData(item: Umkm): Umkm {
  if (item.slug === "kopi-kreweng" || item.id === "UMKM-002") {
    return {
      ...item,
      stockInfo: item.stockInfo || DEFAULT_KOPI_KREWENG_STOCK,
      wholesaleInfo: item.wholesaleInfo || DEFAULT_KOPI_KREWENG_WHOLESALE,
    };
  }
  return item;
}

export function scoreTotal(score: InvestmentScore) {
  const values = [score.distribution, score.technology, score.market, score.finance, score.materials];
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}
