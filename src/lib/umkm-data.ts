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

export interface UmkmSocialLink {
  platform: string;
  value: string;
}

export interface UmkmExtraProduct {
  id: string;
  name: string;
  description?: string | undefined;
  price: string;
  unit?: string | undefined;
  image?: string | undefined;
  stockStatus?: "ready" | "preorder" | "limited" | "out_of_stock" | undefined;
  stockQuantity?: number | undefined;
  wholesalePrice?: string | undefined;
  wholesaleMinOrder?: string | undefined;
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
  extraProducts?: UmkmExtraProduct[];
  socialLinks?: UmkmSocialLink[];
}

export function scoreTotal(score: InvestmentScore) {
  const values = [score.distribution, score.technology, score.market, score.finance, score.materials];
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}
