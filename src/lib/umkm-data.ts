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
  statusLabel: "Tersedia (Ready Stock)",
  quantity: 80,
  unit: "pack (200g)",
  weeklyCapacity: "25–30 kg per minggu",
  leadTime: "1–3 hari kerja untuk pesanan partai besar",
  note: "Kopi sangrai wajan tanah liat (kreweng) khas Klepu, diproses manual dan dikemas segar.",
};

export const DEFAULT_KOPI_KREWENG_WHOLESALE: ProductWholesaleInfo = {
  isAvailable: true,
  minOrder: 10,
  minOrderUnit: "pack (200g)",
  pricePerUnit: 14000,
  priceDisplay: "Rp14.000 / pack (min. 10 pack)",
  tiers: [
    { minQty: 10, price: 14000, label: "Grosir Standar (10–49 pack)" },
    { minQty: 50, price: 13000, label: "Grosir Partai / Reseller (≥ 50 pack)" },
  ],
  packagingOptions: [
    "Kemasan Resmi Kopi Kreweng 200g (Siap Display Toko / Oleh-oleh)",
    "Kemasan Curah / Pouch Polos (Khusus Pasokan Kafe & Kedai)",
  ],
  notes: "Melayani pasokan rutin toko oleh-oleh, kedai kopi, dan pengiriman luar kota.",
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
