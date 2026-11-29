import * as React from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import type {
  Category,
  Opportunity,
  Umkm,
  BusinessFact,
  InvestmentScore,
  ProductStockInfo,
  ProductWholesaleInfo,
  WholesaleTier,
  UmkmExtraProduct,
  UmkmSocialLink,
} from "@/lib/umkm-data";
import { scoreTotal } from "@/lib/umkm-data";
import {
  calculateUmkmScore,
  getScoreVerdict,
  generatePrioritySummary,
  inferCriteriaFromUmkm,
  type UmkmAssessmentCriteria,
} from "@/lib/umkm-scoring";
import { supabase } from "@/integrations/supabase/client";
import { createUploadTargetServerFn } from "@/lib/upload.functions";
import {
  AlertCircle,
  ArrowLeft,
  Save,
  X,
  Store,
  Boxes,
  Cog,
  Sprout,
  Truck,
  Wallet,
  Sparkles,
  Plus,
  Trash2,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  Upload,
  Image as ImageIcon,
  Film,
  ExternalLink,
  Loader2,
  Phone,
  MessageCircle,
  MapPin,
  ShoppingBag,
  PackageCheck,
  Users,
  ListChecks,
  Target,
} from "lucide-react";

/**
 * Ekstraksi nomor WhatsApp bersih dari URL / database value.
 * Mengonversi 628... / +628... menjadi 08... agar nyaman diedit admin.
 */
export function extractWhatsAppNumber(urlOrNumber?: string | null): string {
  if (!urlOrNumber) return "";
  const trimmed = urlOrNumber.trim();
  const phoneMatch = trimmed.match(/[?&]phone=([+\d]+)/);
  if (phoneMatch) {
    const digits = (phoneMatch[1] ?? "").replace(/\D/g, "");
    return digits.startsWith("62") ? "0" + digits.slice(2) : digits;
  }
  const waMatch = trimmed.match(/wa\.me\/([+\d]+)/);
  if (waMatch) {
    const digits = (waMatch[1] ?? "").replace(/\D/g, "");
    return digits.startsWith("62") ? "0" + digits.slice(2) : digits;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("62") ? "0" + digits.slice(2) : digits;
}

/**
 * Format nomor WhatsApp menjadi tautan chat resmi dengan template pesan pembeli.
 */
export function buildWhatsAppLink(val: string, productName?: string, umkmName?: string): string {
  const digits = val.replace(/\D/g, "");
  if (!digits) return "";
  const normalized = digits.startsWith("0")
    ? "62" + digits.slice(1)
    : (digits.startsWith("62") ? digits : "62" + digits);

  const title = (productName || umkmName || "produk").trim();
  const text = `Saya ingin membeli ${title} yang anda tawarkan di Lapak Desa Klepu`;
  return `https://api.whatsapp.com/send?phone=+${normalized}&text=${encodeURIComponent(text)}`;
}

export interface AdminUmkmStats {
  wholesaleTotal: number;
  wholesaleDone: number;
  minatTotal: number;
  minatApprovedOrDone: number;
  investedNominal: number;
  totalEstimatedNominal: number;
}

export interface AdminUmkmEditorProps {
  umkm: Partial<Umkm> | null;
  umkmStats?: AdminUmkmStats | undefined;
  onBack?: () => void;
  onClose?: () => void;
  onSave: (data: Partial<Umkm>) => Promise<void>;
  isSaving: boolean;
  error: string | null;
  isOpen?: boolean;
}

const categories: Category[] = ["Kopi", "Herbal", "Makanan", "Kerajinan", "Kuliner"];
const readinessOptions = ["Siap berkembang", "Prospektif", "Aktif dikembangkan", "Belum siap"];

export function AdminUmkmEditor({
  isOpen,
  onClose,
  onBack,
  umkm,
  umkmStats,
  onSave,
  isSaving,
  error,
}: AdminUmkmEditorProps) {
  const handleBack = onBack || onClose || (() => {});
  const isEditing = !!umkm?.id;
  const [activeTab, setActiveTab] = React.useState<string>("profil");

  // Tab 1: Profil Dasar & Media
  const [name, setName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [owner, setOwner] = React.useState("");
  const [category, setCategory] = React.useState<Category>("Makanan");
  const [product, setProduct] = React.useState("");
  const [summary, setSummary] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [price, setPrice] = React.useState("");
  const [image, setImage] = React.useState("");
  const [photos, setPhotos] = React.useState<string[]>([]);
  const [videos, setVideos] = React.useState<{ src: string; poster: string }[]>([]);
  const [isUploadingImage, setIsUploadingImage] = React.useState(false);
  const [isUploadingAdditional, setIsUploadingAdditional] = React.useState(false);
  const [imageUploadError, setImageUploadError] = React.useState<string | null>(null);

  // Video state
  const [isUploadingVideo, setIsUploadingVideo] = React.useState(false);
  const [videoUploadError, setVideoUploadError] = React.useState<string | null>(null);
  const [newVideoFile, setNewVideoFile] = React.useState<File | null>(null);
  const [newPosterFile, setNewPosterFile] = React.useState<File | null>(null);

  // WhatsApp & Maps & Social Links
  const [whatsappPhone, setWhatsappPhone] = React.useState("");
  const [mapsUrl, setMapsUrl] = React.useState("");
  const [socialLinks, setSocialLinks] = React.useState<UmkmSocialLink[]>([]);
  const [activeStatus, setActiveStatus] = React.useState("Aktif");
  const [readiness, setReadiness] = React.useState("Siap berkembang");

  // Stok & Kapasitas Produk (Tab 1)
  const [stockStatus, setStockStatus] = React.useState<"ready" | "preorder" | "limited" | "out_of_stock">("ready");
  const [stockQuantity, setStockQuantity] = React.useState("");
  const [stockUnit, setStockUnit] = React.useState("pack");
  const [weeklyCapacity, setWeeklyCapacity] = React.useState("");
  const [leadTime, setLeadTime] = React.useState("");
  const [stockNote, setStockNote] = React.useState("");

  // Ketentuan Pembelian Grosir / Reseller (Tab 1)
  const [wholesaleAvailable, setWholesaleAvailable] = React.useState(true);
  const [wholesaleMinOrder, setWholesaleMinOrder] = React.useState("10");
  const [wholesaleMinOrderUnit, setWholesaleMinOrderUnit] = React.useState("pack");
  const [wholesalePrice, setWholesalePrice] = React.useState("");
  const [wholesalePackaging, setWholesalePackaging] = React.useState("");
  const [wholesaleNotes, setWholesaleNotes] = React.useState("");
  const [wholesaleTiers, setWholesaleTiers] = React.useState<WholesaleTier[]>([]);

  // Produk Tambahan / Varian (Tab 1)
  const [extraProducts, setExtraProducts] = React.useState<UmkmExtraProduct[]>([]);
  const [uploadingExtraProductIdx, setUploadingExtraProductIdx] = React.useState<number | null>(null);

  // Tab 2: Operasional & Bahan Baku
  const [rawMaterialNote, setRawMaterialNote] = React.useState("");
  const [ownedMachines, setOwnedMachines] = React.useState("");
  const [neededTools, setNeededTools] = React.useState("");
  const [workforceCount, setWorkforceCount] = React.useState("");
  const [productionPlace, setProductionPlace] = React.useState("");
  const [extraFacts, setExtraFacts] = React.useState<BusinessFact[]>([]);
  const [extraOperations, setExtraOperations] = React.useState<BusinessFact[]>([]);
  const [potentials, setPotentials] = React.useState<string[]>([]);
  const [newPotentialInput, setNewPotentialInput] = React.useState("");

  // Tab 3: Pasar & Penjualan
  const [weeklySales, setWeeklySales] = React.useState("");
  const [largestOrder, setLargestOrder] = React.useState("");
  const [marketText, setMarketText] = React.useState("");
  const [marketNote, setMarketNote] = React.useState("");
  const [marketTargets, setMarketTargets] = React.useState<string[]>([]);
  const [newTargetInput, setNewTargetInput] = React.useState("");

  // Tab 4: Investasi, Peluang & ROI
  const [investment, setInvestment] = React.useState("");
  const [investmentUses, setInvestmentUses] = React.useState<string[]>([]);
  const [newUseInput, setNewUseInput] = React.useState("");
  const [opportunityContext, setOpportunityContext] = React.useState("");
  const [opportunities, setOpportunities] = React.useState<Opportunity[]>([]);
  const [roiPercent, setRoiPercent] = React.useState("±30–45% per tahun");
  const [roiPayback, setRoiPayback] = React.useState("±2–2,5 tahun");
  const [roiBasis, setRoiBasis] = React.useState("");
  const [risks, setRisks] = React.useState<string[]>([]);
  const [newRiskInput, setNewRiskInput] = React.useState("");
  const [mitigations, setMitigations] = React.useState<string[]>([]);
  const [newMitigationInput, setNewMitigationInput] = React.useState("");
  const [prerequisites, setPrerequisites] = React.useState<string[]>([]);
  const [newPrerequisiteInput, setNewPrerequisiteInput] = React.useState("");
  const [roles, setRoles] = React.useState<BusinessFact[]>([]);
  const [gaps, setGaps] = React.useState<string[]>([]);
  const [newGapInput, setNewGapInput] = React.useState("");

  // Tab 5: Prioritas Desa
  const [priorityRank, setPriorityRank] = React.useState("");
  const [priorityTotal, setPriorityTotal] = React.useState("");
  const [customPrioritySummary, setCustomPrioritySummary] = React.useState("");

  // Scoring Criteria Engine state
  const [criteria, setCriteria] = React.useState<UmkmAssessmentCriteria>(inferCriteriaFromUmkm(null));
  const [isManualScoreOverride, setIsManualScoreOverride] = React.useState(false);
  const [manualScore, setManualScore] = React.useState<InvestmentScore>({
    materials: 80,
    market: 80,
    distribution: 75,
    finance: 70,
    technology: 70,
  });

  // Calculate live scores
  const calculatedScore = React.useMemo(() => {
    if (isManualScoreOverride) return manualScore;
    return calculateUmkmScore(criteria);
  }, [criteria, isManualScoreOverride, manualScore]);

  const liveTotal = React.useMemo(() => scoreTotal(calculatedScore), [calculatedScore]);
  const liveVerdict = React.useMemo(() => getScoreVerdict(liveTotal), [liveTotal]);
  const livePrioritySummary = React.useMemo(() => generatePrioritySummary(calculatedScore), [calculatedScore]);

  // Sync state on open/change
  React.useEffect(() => {
    if (umkm) {
      setName(umkm.name || "");
      setSlug(umkm.slug || "");
      setOwner(umkm.owner || "");
      setCategory(umkm.category || "Makanan");
      setProduct(umkm.product || "");
      setSummary(umkm.summary || "");
      setDescription(umkm.description || "");
      setPrice(umkm.price || "");
      setImage(umkm.image || "");
      setPhotos(Array.isArray(umkm.photos) ? [...umkm.photos] : []);
      setVideos(Array.isArray(umkm.videos) ? [...umkm.videos] : []);
      setWhatsappPhone(extractWhatsAppNumber(umkm.whatsapp));
      setMapsUrl(umkm.mapsUrl || "");
      setSocialLinks(Array.isArray(umkm.socialLinks) ? [...umkm.socialLinks] : []);
      setActiveStatus(umkm.activeStatus || "Aktif");
      setReadiness(umkm.readiness || "Siap berkembang");
      setImageUploadError(null);
      setVideoUploadError(null);
      setNewVideoFile(null);
      setNewPosterFile(null);

      // Extract operations (standard 4 + any extra custom rows)
      const ops = umkm.operations || [];
      setRawMaterialNote(ops.find((o) => o.label.toLowerCase().includes("bahan"))?.value || "");
      setOwnedMachines(ops.find((o) => o.label.toLowerCase().includes("sudah dimiliki"))?.value || "");
      setNeededTools(ops.find((o) => o.label.toLowerCase().includes("kebutuhan alat"))?.value || "");
      const standardOpPredicates = ["bahan", "sudah dimiliki", "kebutuhan alat", "legalitas"];
      setExtraOperations(
        ops.filter((o) => !standardOpPredicates.some((kw) => o.label.toLowerCase().includes(kw))),
      );

      // Extract facts (standard 5 + any extra custom rows)
      const facts = umkm.facts || [];
      setWeeklySales(facts.find((f) => f.label.toLowerCase().includes("penjualan"))?.value || "");
      setLargestOrder(facts.find((f) => f.label.toLowerCase().includes("terbesar"))?.value || "");
      setWorkforceCount(facts.find((f) => f.label.toLowerCase().includes("tenaga kerja"))?.value || "");
      setProductionPlace(facts.find((f) => f.label.toLowerCase().includes("tempat produksi"))?.value || "");
      const standardFactPredicates = ["harga produk", "penjualan", "terbesar", "tenaga kerja", "tempat produksi"];
      setExtraFacts(
        facts.filter((f) => !standardFactPredicates.some((kw) => f.label.toLowerCase().includes(kw))),
      );

      setPotentials(umkm.potentials && umkm.potentials.length > 0 ? [...umkm.potentials] : []);

      // Market
      setMarketText(umkm.market || "");
      setMarketNote(umkm.marketNote || "");
      setMarketTargets(umkm.marketTargets && umkm.marketTargets.length > 0 ? [...umkm.marketTargets] : []);

      // Investment & Opportunities
      setInvestment(umkm.investment || "");
      setInvestmentUses(umkm.investmentUse && umkm.investmentUse.length > 0 ? [...umkm.investmentUse] : []);
      setOpportunityContext(umkm.opportunityContext || "");
      setOpportunities(umkm.opportunities && umkm.opportunities.length > 0 ? [...umkm.opportunities] : []);
      setRoiPercent(umkm.roiSimulation?.roi || "±30–45% per tahun");
      setRoiPayback(umkm.roiSimulation?.payback || "±2–2,5 tahun");
      setRoiBasis(umkm.roiSimulation?.basis || "");
      setRisks(umkm.risks && umkm.risks.length > 0 ? [...umkm.risks] : []);
      setMitigations(umkm.mitigations && umkm.mitigations.length > 0 ? [...umkm.mitigations] : []);
      setPrerequisites(umkm.prerequisites && umkm.prerequisites.length > 0 ? [...umkm.prerequisites] : []);
      setRoles(umkm.roles && umkm.roles.length > 0 ? [...umkm.roles] : []);
      setGaps(umkm.gaps && umkm.gaps.length > 0 ? [...umkm.gaps] : []);

      // Criteria & Scores & Priority
      const inferred = inferCriteriaFromUmkm(umkm);
      setCriteria(inferred);
      if (umkm.score) {
        setManualScore(umkm.score);
      }
      setIsManualScoreOverride(false);
      setPriorityRank(typeof umkm.priorityRank === "number" ? String(umkm.priorityRank) : "");
      setPriorityTotal(typeof umkm.priorityTotal === "number" ? String(umkm.priorityTotal) : "");
      setCustomPrioritySummary(umkm.prioritySummary || "");

      // Stok & Grosir & Extra Products
      setExtraProducts(Array.isArray(umkm.extraProducts) ? [...umkm.extraProducts] : []);
      if (umkm.stockInfo) {
        setStockStatus(umkm.stockInfo.status || "ready");
        setStockQuantity(typeof umkm.stockInfo.quantity === "number" ? String(umkm.stockInfo.quantity) : "");
        setStockUnit(umkm.stockInfo.unit || "pack");
        setWeeklyCapacity(umkm.stockInfo.weeklyCapacity || "");
        setLeadTime(umkm.stockInfo.leadTime || "");
        setStockNote(umkm.stockInfo.note || "");
      } else {
        setStockStatus("ready");
        setStockQuantity("");
        setStockUnit("pack");
        setWeeklyCapacity("");
        setLeadTime("");
        setStockNote("");
      }

      if (umkm.wholesaleInfo) {
        setWholesaleAvailable(umkm.wholesaleInfo.isAvailable);
        setWholesaleMinOrder(String(umkm.wholesaleInfo.minOrder || 10));
        setWholesaleMinOrderUnit(umkm.wholesaleInfo.minOrderUnit || "pack");
        setWholesalePrice(umkm.wholesaleInfo.pricePerUnit ? String(umkm.wholesaleInfo.pricePerUnit) : "");
        setWholesalePackaging(umkm.wholesaleInfo.packagingOptions?.join("\n") || "");
        setWholesaleNotes(umkm.wholesaleInfo.notes || "");
        setWholesaleTiers(Array.isArray(umkm.wholesaleInfo.tiers) ? [...umkm.wholesaleInfo.tiers] : []);
      } else {
        setWholesaleAvailable(true);
        setWholesaleMinOrder("10");
        setWholesaleMinOrderUnit("pack");
        setWholesalePrice("");
        setWholesalePackaging("");
        setWholesaleNotes("");
        setWholesaleTiers([]);
      }
    } else {
      // Reset for new UMKM
      setName("");
      setSlug("");
      setOwner("");
      setCategory("Makanan");
      setProduct("");
      setSummary("");
      setDescription("");
      setPrice("");
      setImage("");
      setPhotos([]);
      setVideos([]);
      setWhatsappPhone("");
      setMapsUrl("");
      setSocialLinks([]);
      setActiveStatus("Aktif");
      setReadiness("Siap berkembang");
      setImageUploadError(null);
      setVideoUploadError(null);
      setNewVideoFile(null);
      setNewPosterFile(null);

      setRawMaterialNote("");
      setOwnedMachines("");
      setNeededTools("");
      setWorkforceCount("");
      setProductionPlace("");
      setExtraFacts([]);
      setExtraOperations([]);
      setPotentials([]);

      setWeeklySales("");
      setLargestOrder("");
      setMarketText("");
      setMarketNote("");
      setMarketTargets(["Wisatawan lokal", "Pusat oleh-oleh", "Toko daring / WhatsApp"]);

      setInvestment("Rp15–25 juta");
      setInvestmentUses(["Pengadaan mesin penunjang", "Peralatan pengemasan", "Modal bahan baku"]);
      setOpportunityContext("");
      setOpportunities([
        {
          name: "Kemasan Premium",
          investment: "Rp5–10 juta",
          detail: "Kemasan eksklusif bersegel dengan label tanggal produksi dan profil rasa.",
          recommended: true,
          recommendedReason: "Meningkatkan daya tarik suvenir dan nilai jual produk.",
        },
      ]);
      setRoiPercent("±30–45% per tahun");
      setRoiPayback("±2–2,5 tahun");
      setRoiBasis("Perhitungan berbasis volume pesanan stabil dan efisiensi kapasitas produksi mesin.");
      setRisks(["Kestabilan pasokan bahan baku musiman", "Fluktuasi harga kemasan"]);
      setMitigations(["Kerja sama pasokan jangka panjang dengan petani", "Standar operasional produksi (SOP)"]);
      setPrerequisites([]);
      setRoles([]);
      setGaps([]);

      const initialCriteria = inferCriteriaFromUmkm(null);
      setCriteria(initialCriteria);
      setIsManualScoreOverride(false);
      setPriorityRank("");
      setPriorityTotal("");
      setCustomPrioritySummary("");

      setExtraProducts([]);
      setStockStatus("ready");
      setStockQuantity("");
      setStockUnit("pack");
      setWeeklyCapacity("");
      setLeadTime("");
      setStockNote("");
      setWholesaleAvailable(true);
      setWholesaleMinOrder("10");
      setWholesaleMinOrderUnit("pack");
      setWholesalePrice("");
      setWholesalePackaging("");
      setWholesaleNotes("");
      setWholesaleTiers([]);
    }
    setActiveTab("profil");
  }, [umkm, isOpen]);

  // Helper upload file ke Supabase Storage bucket 'umkm-media'
  const uploadToStorage = async (file: File, prefix: string): Promise<string> => {
    const cleanSlug = (slug || name || "media").toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/(^-|-$)/g, "");
    const res = await createUploadTargetServerFn({
      data: {
        kind: "umkm-media",
        contentType: file.type,
        size: file.size,
        prefix: `${prefix}-${cleanSlug}`,
      },
    });
    if (!res.success || !res.target) {
      throw new Error(res.error || "Gagal menyiapkan unggahan");
    }

    const { error: uploadErr } = await supabase.storage
      .from(res.target.bucket)
      .uploadToSignedUrl(res.target.path, res.target.uploadToken, file, { cacheControl: "3600" });

    if (uploadErr) {
      throw new Error(uploadErr.message || "Gagal mengunggah berkas ke penyimpanan storage");
    }

    return res.target.publicUrl;
  };

  const handleUploadMainPhoto = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      const msg = "Ukuran foto maksimal 10MB";
      setImageUploadError(msg);
      toast.error(msg);
      return;
    }
    try {
      setIsUploadingImage(true);
      setImageUploadError(null);
      const url = await uploadToStorage(file, "produk");
      setImage(url);
      toast.success("Foto utama produk berhasil diunggah!");
    } catch (err: any) {
      const msg = err.message || "Gagal mengunggah foto utama";
      setImageUploadError(msg);
      toast.error(msg);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleUploadAdditionalPhotos = async (files: File[]) => {
    try {
      setIsUploadingAdditional(true);
      setImageUploadError(null);
      const uploaded: string[] = [];
      for (const f of files) {
        if (f.size > 10 * 1024 * 1024) {
          toast.error(`File "${f.name}" melebihi batas 10MB.`);
          continue;
        }
        const url = await uploadToStorage(f, "galeri");
        uploaded.push(url);
      }
      if (uploaded.length > 0) {
        setPhotos((prev) => [...prev, ...uploaded]);
        toast.success(`${uploaded.length} foto galeri berhasil ditambahkan!`);
      }
    } catch (err: any) {
      const msg = err.message || "Gagal mengunggah foto tambahan";
      setImageUploadError(msg);
      toast.error(msg);
    } finally {
      setIsUploadingAdditional(false);
    }
  };

  const handleUploadAndAddVideo = async () => {
    try {
      setIsUploadingVideo(true);
      setVideoUploadError(null);

      if (!newVideoFile) {
        const msg = "Pilih berkas video terlebih dahulu.";
        setVideoUploadError(msg);
        toast.error(msg);
        return;
      }

      if (newVideoFile.size > 50 * 1024 * 1024) {
        throw new Error("Ukuran video melebihi batas 50MB. Harap kompres terlebih dahulu.");
      }

      const videoSrc = await uploadToStorage(newVideoFile, "video");
      let posterSrc = image || "/assets/produk.webp";

      if (newPosterFile) {
        if (newPosterFile.size > 10 * 1024 * 1024) {
          throw new Error("Ukuran foto poster maksimal 10MB.");
        }
        posterSrc = await uploadToStorage(newPosterFile, "poster");
      }

      setVideos((prev) => [...prev, { src: videoSrc, poster: posterSrc }]);
      setNewVideoFile(null);
      setNewPosterFile(null);
      toast.success("Video profil berhasil ditambahkan!");
    } catch (err: any) {
      const msg = err.message || "Gagal mengunggah video";
      setVideoUploadError(msg);
      toast.error(msg);
    } finally {
      setIsUploadingVideo(false);
    }
  };

  // Handle Tag/List additions
  const handleAddTarget = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ("key" in e && e.key !== "Enter") return;
    e.preventDefault();
    const val = newTargetInput.trim();
    if (val && !marketTargets.includes(val)) {
      setMarketTargets([...marketTargets, val]);
      setNewTargetInput("");
    }
  };

  const handleAddUse = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ("key" in e && e.key !== "Enter") return;
    e.preventDefault();
    const val = newUseInput.trim();
    if (val && !investmentUses.includes(val)) {
      setInvestmentUses([...investmentUses, val]);
      setNewUseInput("");
    }
  };

  const handleAddRisk = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ("key" in e && e.key !== "Enter") return;
    e.preventDefault();
    const val = newRiskInput.trim();
    if (val && !risks.includes(val)) {
      setRisks([...risks, val]);
      setNewRiskInput("");
    }
  };

  const handleAddMitigation = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ("key" in e && e.key !== "Enter") return;
    e.preventDefault();
    const val = newMitigationInput.trim();
    if (val && !mitigations.includes(val)) {
      setMitigations([...mitigations, val]);
      setNewMitigationInput("");
    }
  };

  const handleAddPotential = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ("key" in e && e.key !== "Enter") return;
    e.preventDefault();
    const val = newPotentialInput.trim();
    if (val && !potentials.includes(val)) {
      setPotentials([...potentials, val]);
      setNewPotentialInput("");
    }
  };

  const handleAddPrerequisite = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ("key" in e && e.key !== "Enter") return;
    e.preventDefault();
    const val = newPrerequisiteInput.trim();
    if (val && !prerequisites.includes(val)) {
      setPrerequisites([...prerequisites, val]);
      setNewPrerequisiteInput("");
    }
  };

  const handleAddGap = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ("key" in e && e.key !== "Enter") return;
    e.preventDefault();
    const val = newGapInput.trim();
    if (val && !gaps.includes(val)) {
      setGaps([...gaps, val]);
      setNewGapInput("");
    }
  };

  const handleAddExtraProduct = () => {
    setExtraProducts((prev) => [
      ...prev,
      {
        id: `PRD-${Date.now().toString().slice(-5)}-${prev.length + 1}`,
        name: "",
        price: "",
        unit: stockUnit || "pack",
        stockStatus: "ready",
      },
    ]);
  };

  const handleUploadExtraProductPhoto = async (idx: number, file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Ukuran foto produk maksimal 10MB");
      return;
    }
    try {
      setUploadingExtraProductIdx(idx);
      const url = await uploadToStorage(file, "produk-tambahan");
      setExtraProducts((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, image: url } : item)),
      );
      toast.success("Foto produk tambahan berhasil diunggah!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Gagal mengunggah foto");
    } finally {
      setUploadingExtraProductIdx(null);
    }
  };

  const handleAddOpportunity = () => {
    setOpportunities([
      ...opportunities,
      {
        name: "Peluang Baru",
        investment: "Rp5–10 juta",
        detail: "Deskripsi peluang pengembangan produk atau pasar.",
        recommended: false,
      },
    ]);
  };

  const handleRemoveOpportunity = (idx: number) => {
    setOpportunities(opportunities.filter((_, i) => i !== idx));
  };

  const handleOpportunityChange = (idx: number, field: keyof Opportunity, value: any) => {
    const updated = [...opportunities];
    updated[idx] = { ...updated[idx]!, [field]: value };
    setOpportunities(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const generatedSlug =
      slug.trim() ||
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

    // Build facts (standard 5 + any custom facts preserved/added by admin)
    const facts: BusinessFact[] = [
      { label: "Harga produk", value: price.trim() || "-" },
      { label: "Penjualan", value: weeklySales.trim() || "Rutin aktif" },
      { label: "Pesanan terbesar", value: largestOrder.trim() || "-" },
      { label: "Tenaga kerja", value: workforceCount.trim() || "Pengelola & keluarga" },
      { label: "Tempat produksi", value: productionPlace.trim() || "Rumah tangga Desa Klepu" },
      ...extraFacts.filter((f) => f.label.trim() && f.value.trim()),
    ];

    // Build operations (standard 4 + any custom operations preserved/added by admin)
    const operations: BusinessFact[] = [
      {
        label: "Bahan baku",
        value: rawMaterialNote.trim() || "Hasil perkebunan & potensi Desa Klepu",
      },
      {
        label: "Mesin yang sudah dimiliki",
        value: ownedMachines.trim() || "Peralatan pengolahan dasar",
      },
      {
        label: "Kebutuhan alat",
        value: neededTools.trim() || "Mesin penunjang peningkatan kapasitas",
      },
      {
        label: "Legalitas",
        value: criteria.licenses.length > 0 ? criteria.licenses.join(", ") : "Dalam proses pendampingan desa",
      },
      ...extraOperations.filter((o) => o.label.trim() && o.value.trim()),
    ];

    const stockQtyNum = stockQuantity.trim() ? parseInt(stockQuantity.trim(), 10) : undefined;
    const wsPriceNum = wholesalePrice.trim() ? parseInt(wholesalePrice.replace(/\D/g, ""), 10) : undefined;
    const wsMinOrderNum = wholesaleMinOrder.trim() ? parseInt(wholesaleMinOrder.trim(), 10) : 10;

    const stockInfo: ProductStockInfo = {
      status: stockStatus,
      statusLabel:
        stockStatus === "ready"
          ? "Tersedia (Ready Stock)"
          : stockStatus === "preorder"
          ? "Pre-Order"
          : stockStatus === "limited"
          ? "Stok Terbatas"
          : "Stok Habis",
      quantity: isNaN(stockQtyNum as number) ? undefined : stockQtyNum,
      unit: stockUnit.trim() || "pack",
      weeklyCapacity: weeklyCapacity.trim() || undefined,
      leadTime: leadTime.trim() || undefined,
      note: stockNote.trim() || undefined,
    };

    const cleanTiers = wholesaleTiers
      .filter((t) => t.label.trim() && t.price > 0)
      .map((t) => ({
        minQty: Number(t.minQty) || 1,
        price: Number(t.price) || 0,
        label: t.label.trim(),
      }));

    const wholesaleInfo: ProductWholesaleInfo = {
      isAvailable: wholesaleAvailable,
      minOrder: isNaN(wsMinOrderNum) ? 10 : wsMinOrderNum,
      minOrderUnit: wholesaleMinOrderUnit.trim() || "pack",
      pricePerUnit: wsPriceNum || 0,
      priceDisplay: wsPriceNum ? `Rp${wsPriceNum.toLocaleString("id-ID")} / ${wholesaleMinOrderUnit.trim() || "pack"}` : undefined,
      tiers: cleanTiers.length > 0 ? cleanTiers : undefined,
      packagingOptions: wholesalePackaging.trim()
        ? wholesalePackaging.split("\n").map((s) => s.trim()).filter(Boolean)
        : undefined,
      notes: wholesaleNotes.trim() || undefined,
    };

    const cleanExtraProducts: UmkmExtraProduct[] = extraProducts
      .filter((p) => p.name.trim())
      .map((p, idx) => ({
        id: p.id || `PRD-${idx + 1}`,
        name: p.name.trim(),
        price: p.price.trim() || "Konfirmasi pengelola",
        ...(p.description?.trim() ? { description: p.description.trim() } : {}),
        ...(p.unit?.trim() ? { unit: p.unit.trim() } : {}),
        ...(p.image?.trim() ? { image: p.image.trim() } : {}),
        ...(p.stockStatus ? { stockStatus: p.stockStatus } : {}),
        ...(typeof p.stockQuantity === "number" && !Number.isNaN(p.stockQuantity)
          ? { stockQuantity: p.stockQuantity }
          : {}),
        ...(p.wholesalePrice?.trim() ? { wholesalePrice: p.wholesalePrice.trim() } : {}),
        ...(p.wholesaleMinOrder?.trim() ? { wholesaleMinOrder: p.wholesaleMinOrder.trim() } : {}),
      }));

    const cleanSocialLinks = socialLinks
      .map((s) => ({ platform: s.platform.trim() || "Instagram", value: s.value.trim() }))
      .filter((s) => s.value.length > 0);
    const cleanRoles = roles.filter((r) => r.label.trim() && r.value.trim());
    const parsedRank = priorityRank.trim() ? parseInt(priorityRank.trim(), 10) : undefined;
    const parsedTotal = priorityTotal.trim() ? parseInt(priorityTotal.trim(), 10) : undefined;

    const payload: Partial<Umkm> = {
      ...(umkm || {}),
      id: umkm?.id || `UMKM-${Date.now().toString().slice(-3)}`,
      name: name.trim(),
      slug: generatedSlug,
      owner: owner.trim(),
      category,
      product: product.trim() || name.trim(),
      summary: summary.trim() || `${name.trim()} adalah usaha olahan unggulan Desa Klepu, Ponorogo.`,
      description: description.trim() || summary.trim(),
      price: price.trim() || "Konfirmasi pengelola",
      image: image.trim() || "/assets/produk.webp",
      imageAlt: `Kemasan produk ${name.trim()} dari Desa Klepu`,
      photos: photos.length > 0 ? photos : undefined,
      videos: videos.length > 0 ? videos : undefined,
      extraProducts: cleanExtraProducts.length > 0 ? cleanExtraProducts : undefined,
      activeStatus,
      readiness,
      investment: investment.trim() || "Rp15–25 juta",
      investmentUse: investmentUses.length > 0 ? investmentUses : ["Mesin operasional", "Modal kerja awal"],
      market: marketText.trim() || "Wisatawan, toko oleh-oleh, dan jaringan pembeli daring.",
      marketTargets: marketTargets.length > 0 ? marketTargets : ["Wisatawan lokal", "Pusat oleh-oleh"],
      marketNote: marketNote.trim(),
      facts,
      operations,
      potentials: potentials.length > 0 ? potentials : undefined,
      opportunityContext:
        opportunityContext.trim() ||
        `Peluang pengembangan dan perluasan pasar untuk ${name.trim()}.`,
      opportunities,
      risks: risks.length > 0 ? risks : ["Kestabilan bahan baku musiman"],
      mitigations: mitigations.length > 0 ? mitigations : ["Kemitraan pasokan desa"],
      prerequisites: prerequisites.length > 0 ? prerequisites : [],
      roles: cleanRoles.length > 0 ? cleanRoles : undefined,
      gaps: gaps.length > 0 ? gaps : undefined,
      priorityRank: parsedRank !== undefined && !Number.isNaN(parsedRank) ? parsedRank : undefined,
      priorityTotal: parsedTotal !== undefined && !Number.isNaN(parsedTotal) ? parsedTotal : undefined,
      roiSimulation: {
        roi: roiPercent.trim(),
        payback: roiPayback.trim(),
        basis: roiBasis.trim() || "Simulasi kapasitas produksi dan estimasi serapan pasar.",
      },
      score: calculatedScore,
      prioritySummary: customPrioritySummary.trim() || livePrioritySummary,
      whatsapp: whatsappPhone.trim() ? buildWhatsAppLink(whatsappPhone, product || name) : "",
      mapsUrl: mapsUrl.trim(),
      socialLinks: cleanSocialLinks.length > 0 ? cleanSocialLinks : undefined,
      stockInfo,
      wholesaleInfo,
      // photos/videos/extraProducts are deliberately undefined when emptied, so the saved record drops them
    } as Partial<Umkm>;

    await onSave(payload);
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-clay">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleBack}
              className="-ml-2.5 h-8 gap-2 text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-4" /> Kembali ke Daftar UMKM
            </Button>

            <div className="flex flex-wrap items-center gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-clay">
                <Store className="size-6" />
              </span>
              <div>
                <h1 className="font-display text-2xl font-extrabold sm:text-3xl text-foreground">
                  {isEditing ? `Edit Profil UMKM: ${name || umkm?.name}` : "Tambah UMKM Baru"}
                </h1>
                <p className="text-xs text-muted-foreground">
                  Manajemen menyeluruh profil usaha, operasional desa, target pasar, peluang investasi, dan skor kelayakan otomatis.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
                Kategori: {category}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  activeStatus === "Aktif"
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                Status: {activeStatus}
              </span>
              <span className="rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-muted-foreground">
                Kesiapan: {readiness}
              </span>
              <span className="rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-xs font-bold text-primary">
                Skor: {liveTotal}/100 ({liveVerdict})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:justify-end">
            <Button type="button" variant="outline" size="sm" onClick={handleBack} disabled={isSaving} className="h-9 font-semibold">
              Batal
            </Button>
            <Button type="submit" form="umkm-form" variant="clay" size="sm" disabled={isSaving} className="h-9 gap-2 font-bold">
              <Save className="size-4" />
              {isSaving ? "Menyimpan..." : isEditing ? "Simpan Perubahan" : "Terbitkan UMKM"}
            </Button>
          </div>
        </div>
      </div>

      {isEditing && umkmStats && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
              <span>Pesanan Grosir Masuk</span>
              <ShoppingBag className="size-4 text-primary" />
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold text-foreground">
              {umkmStats.wholesaleTotal} <span className="text-xs font-semibold text-muted-foreground">pesanan</span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {umkmStats.wholesaleDone} pesanan selesai
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
              <span>Minat & Kontrak Kerjasama</span>
              <PackageCheck className="size-4 text-primary" />
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold text-foreground">
              {umkmStats.minatTotal} <span className="text-xs font-semibold text-muted-foreground">pengajuan</span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {umkmStats.minatApprovedOrDone} disetujui / selesai
            </p>
          </div>

          <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-primary">
              <span>Dana Investasi Terealisasi</span>
              <Wallet className="size-4 text-primary" />
            </div>
            <p className="mt-2 font-display text-xl font-extrabold text-primary">
              {new Intl.NumberFormat("id-ID", {
                style: "currency",
                currency: "IDR",
                maximumFractionDigits: 0,
              }).format(umkmStats.investedNominal)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Total estimasi semua pengajuan:{" "}
              {new Intl.NumberFormat("id-ID", {
                style: "currency",
                currency: "IDR",
                maximumFractionDigits: 0,
              }).format(umkmStats.totalEstimatedNominal)}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-xs font-semibold text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form id="umkm-form" onSubmit={handleSubmit} className="space-y-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-2xl bg-muted/60 p-1 text-xs sm:grid-cols-5">
              <TabsTrigger value="profil" className="rounded-xl py-2 font-bold">
                1. Profil & Media
              </TabsTrigger>
              <TabsTrigger value="operasional" className="rounded-xl py-2 font-bold">
                2. Bahan & Operasional
              </TabsTrigger>
              <TabsTrigger value="pasar" className="rounded-xl py-2 font-bold">
                3. Pasar & Penjualan
              </TabsTrigger>
              <TabsTrigger value="investasi" className="rounded-xl py-2 font-bold">
                4. Investasi & Peluang
              </TabsTrigger>
              <TabsTrigger value="scoring" className="rounded-xl py-2 font-bold text-primary">
                5. Live Skor ({liveTotal})
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: PROFIL & MEDIA */}
            <TabsContent value="profil" className="mt-6 space-y-6 rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-clay">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="u-name" className="text-xs font-bold">Nama UMKM *</Label>
                  <Input
                    id="u-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Kopi Family"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="u-slug" className="text-xs font-bold">Tautan Singkat Halaman (Otomatis jika kosong)</Label>
                  <Input
                    id="u-slug"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="kopi-family"
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="u-owner" className="text-xs font-bold">Pemilik / Pengelola *</Label>
                  <Input
                    id="u-owner"
                    required
                    value={owner}
                    onChange={(e) => setOwner(e.target.value)}
                    placeholder="Nama pemilik usaha"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="u-category" className="text-xs font-bold">Kategori Komoditas *</Label>
                  <select
                    id="u-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Category)}
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="u-product" className="text-xs font-bold">Nama Produk Utama *</Label>
                  <Input
                    id="u-product"
                    required
                    value={product}
                    onChange={(e) => setProduct(e.target.value)}
                    placeholder="Contoh: Kopi Liberika 150g"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="u-price" className="text-xs font-bold">Kisaran Harga Produk</Label>
                  <Input
                    id="u-price"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="Contoh: Rp17.000 / bungkus"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="u-status" className="text-xs font-bold">Status Usaha</Label>
                  <select
                    id="u-status"
                    value={activeStatus}
                    onChange={(e) => setActiveStatus(e.target.value)}
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="u-readiness" className="text-xs font-bold">Tingkat Kesiapan</Label>
                  <select
                    id="u-readiness"
                    value={readiness}
                    onChange={(e) => setReadiness(e.target.value)}
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
                  >
                    {readinessOptions.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="u-summary" className="text-xs font-bold">Ringkasan Singkat (Muncul di kartu)</Label>
                <Input
                  id="u-summary"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Kopi Liberika rumahan dengan pasar wisata dan oleh-oleh yang sudah terbentuk."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="u-desc" className="text-xs font-bold">Deskripsi Lengkap Usaha</Label>
                <Textarea
                  id="u-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ceritakan latar belakang, sejarah bahan baku lokal pegunungan Klepu, dan proses pembuatannya..."
                />
              </div>

              {/* Informasi Stok & Kapasitas Produk */}
              <div className="rounded-2xl border border-border/80 bg-muted/20 p-5 space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Boxes className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-foreground">Informasi Stok & Kapasitas Produk</h3>
                    <p className="text-[11px] text-muted-foreground">
                      Status stok siap kirim dan estimasi kapasitas berkala untuk pembeli eceran maupun rombongan.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="u-stock-status" className="text-xs font-bold">Status Ketersediaan</Label>
                    <select
                      id="u-stock-status"
                      value={stockStatus}
                      onChange={(e) => setStockStatus(e.target.value as any)}
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
                    >
                      <option value="ready">Tersedia (Ready Stock)</option>
                      <option value="preorder">Pre-Order (Pesan Terlebih Dahulu)</option>
                      <option value="limited">Stok Terbatas</option>
                      <option value="out_of_stock">Stok Habis</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="u-stock-qty" className="text-xs font-bold">Jumlah Stok Siap Kirim</Label>
                    <Input
                      id="u-stock-qty"
                      type="number"
                      min={0}
                      value={stockQuantity}
                      onChange={(e) => setStockQuantity(e.target.value)}
                      placeholder="Contoh: 80"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="u-stock-unit" className="text-xs font-bold">Satuan Kemasan</Label>
                    <Input
                      id="u-stock-unit"
                      value={stockUnit}
                      onChange={(e) => setStockUnit(e.target.value)}
                      placeholder="Contoh: pack (200g) / botol / pcs"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-1">
                    <Label htmlFor="u-stock-cap" className="text-xs font-bold">Kapasitas Produksi</Label>
                    <Input
                      id="u-stock-cap"
                      value={weeklyCapacity}
                      onChange={(e) => setWeeklyCapacity(e.target.value)}
                      placeholder="Contoh: 25–30 kg per minggu"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="u-stock-lead" className="text-xs font-bold">Waktu Pengadaan / Lead Time</Label>
                    <Input
                      id="u-stock-lead"
                      value={leadTime}
                      onChange={(e) => setLeadTime(e.target.value)}
                      placeholder="Contoh: 1–3 hari kerja untuk pesanan partai besar"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="u-stock-note" className="text-xs font-bold">Catatan Kondisi Stok & Kemasan</Label>
                  <Input
                    id="u-stock-note"
                    value={stockNote}
                    onChange={(e) => setStockNote(e.target.value)}
                    placeholder="Contoh: Kopi sangrai wajan tanah liat (kreweng), diproses manual dan dikemas segar."
                  />
                </div>
              </div>

              {/* Ketentuan Pembelian Grosir (B2B / Reseller) */}
              <div className="rounded-2xl border border-primary/20 bg-primary/[0.02] p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="grid size-8 place-items-center rounded-xl bg-primary text-primary-foreground">
                      <Store className="size-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-foreground">Jalur Pembelian Grosir (B2B / Reseller)</h3>
                      <p className="text-[11px] text-muted-foreground">
                        Atur harga grosir dan ketentuan pemesanan pasokan untuk toko oleh-oleh, kedai, dan distributor.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">Buka Grosir</span>
                    <Switch
                      checked={wholesaleAvailable}
                      onCheckedChange={setWholesaleAvailable}
                    />
                  </div>
                </div>

                {wholesaleAvailable && (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="u-ws-price" className="text-xs font-bold">Harga Grosir Satuan (Rp) *</Label>
                        <Input
                          id="u-ws-price"
                          value={wholesalePrice}
                          onChange={(e) => setWholesalePrice(e.target.value)}
                          placeholder="Contoh: 14000"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="u-ws-min" className="text-xs font-bold">Minimal Pembelian (MOQ) *</Label>
                        <Input
                          id="u-ws-min"
                          type="number"
                          min={1}
                          value={wholesaleMinOrder}
                          onChange={(e) => setWholesaleMinOrder(e.target.value)}
                          placeholder="Contoh: 10"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="u-ws-unit" className="text-xs font-bold">Satuan Grosir</Label>
                        <Input
                          id="u-ws-unit"
                          value={wholesaleMinOrderUnit}
                          onChange={(e) => setWholesaleMinOrderUnit(e.target.value)}
                          placeholder="Contoh: pack (200g) / dus"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="u-ws-pack" className="text-xs font-bold">Pilihan Kemasan Grosir (1 per baris)</Label>
                        <Textarea
                          id="u-ws-pack"
                          rows={2}
                          value={wholesalePackaging}
                          onChange={(e) => setWholesalePackaging(e.target.value)}
                          placeholder="Kemasan Resmi Kopi Kreweng 200g (Siap Display)&#10;Kemasan Curah / Pouch Polos (Khusus Kafe & Kedai)"
                          className="text-xs"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="u-ws-notes" className="text-xs font-bold">Ketentuan & Catatan Grosir</Label>
                        <Textarea
                          id="u-ws-notes"
                          rows={2}
                          value={wholesaleNotes}
                          onChange={(e) => setWholesaleNotes(e.target.value)}
                          placeholder="Contoh: Melayani pasokan rutin toko oleh-oleh, kedai kopi, dan pengiriman luar kota."
                          className="text-xs"
                        />
                      </div>
                    </div>

                    {/* Potongan Harga Bertingkat (Tiers) */}
                    <div className="space-y-2 pt-2 border-t border-border/60">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <Label className="text-xs font-bold">Daftar Potongan Harga Grosir (Opsional)</Label>
                          <p className="text-[11px] text-muted-foreground">
                            Contoh: beli 10–49 pack harga Rp14.000, beli 50+ pack harga Rp13.000.
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setWholesaleTiers((prev) => [...prev, { minQty: 10, price: 0, label: "" }])
                          }
                          className="h-7 gap-1 text-xs shrink-0"
                        >
                          <Plus className="size-3" /> Tambah Tingkat Harga
                        </Button>
                      </div>

                      {wholesaleTiers.length > 0 && (
                        <div className="space-y-2">
                          {wholesaleTiers.map((tier, idx) => (
                            <div
                              key={idx}
                              className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-background p-2.5 sm:grid-cols-[1.5fr_0.7fr_0.9fr_auto] sm:items-end"
                            >
                              <div className="space-y-1">
                                <Label className="text-[10px] font-bold">Keterangan Paket</Label>
                                <Input
                                  value={tier.label}
                                  onChange={(e) =>
                                    setWholesaleTiers((prev) =>
                                      prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row)),
                                    )
                                  }
                                  placeholder="misal: 10–49 bungkus"
                                  className="h-8 text-xs"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[10px] font-bold">Min. Beli</Label>
                                <Input
                                  type="number"
                                  min={1}
                                  value={tier.minQty}
                                  onChange={(e) =>
                                    setWholesaleTiers((prev) =>
                                      prev.map((row, i) =>
                                        i === idx ? { ...row, minQty: Number(e.target.value) || 1 } : row,
                                      ),
                                    )
                                  }
                                  className="h-8 text-xs"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[10px] font-bold">Harga / Satuan (Rp)</Label>
                                <Input
                                  type="number"
                                  min={0}
                                  value={tier.price || ""}
                                  onChange={(e) =>
                                    setWholesaleTiers((prev) =>
                                      prev.map((row, i) =>
                                        i === idx ? { ...row, price: Number(e.target.value) || 0 } : row,
                                      ),
                                    )
                                  }
                                  placeholder="14000"
                                  className="h-8 text-xs"
                                />
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => setWholesaleTiers((prev) => prev.filter((_, i) => i !== idx))}
                                className="size-8 text-muted-foreground hover:text-destructive"
                                title="Hapus tingkat harga"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Produk Tambahan / Varian Lain dalam UMKM Ini */}
              <div className="rounded-2xl border border-border/80 bg-muted/20 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
                      <ShoppingBag className="size-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-foreground">Produk Tambahan / Varian Lain (Opsional)</h3>
                      <p className="text-[11px] text-muted-foreground">
                        Jika usaha ini punya beberapa produk atau ukuran kemasan lain, tambahkan di sini tanpa perlu membuat profil UMKM baru.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddExtraProduct}
                    className="h-8 gap-1.5 text-xs font-bold"
                  >
                    <Plus className="size-3.5" /> Tambah Produk Lain
                  </Button>
                </div>

                {extraProducts.length === 0 ? (
                  <p className="text-xs italic text-muted-foreground">
                    Belum ada produk tambahan. Saat ini hanya Produk Utama di atas yang ditampilkan.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {extraProducts.map((ep, idx) => (
                      <div key={ep.id || idx} className="rounded-2xl border border-border bg-background p-4 shadow-sm space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-primary">Produk Tambahan #{idx + 1}</span>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => setExtraProducts((prev) => prev.filter((_, i) => i !== idx))}
                            className="h-7 gap-1 text-xs"
                          >
                            <Trash2 className="size-3" /> Hapus
                          </Button>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div className="space-y-1">
                            <Label className="text-[11px] font-bold">Nama Produk / Varian *</Label>
                            <Input
                              value={ep.name}
                              onChange={(e) =>
                                setExtraProducts((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row)),
                                )
                              }
                              placeholder="misal: Kopi Drip Bag 10g"
                              className="h-9 text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px] font-bold">Harga Eceran</Label>
                            <Input
                              value={ep.price}
                              onChange={(e) =>
                                setExtraProducts((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, price: e.target.value } : row)),
                                )
                              }
                              placeholder="misal: Rp18.000 / box"
                              className="h-9 text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px] font-bold">Satuan</Label>
                            <Input
                              value={ep.unit || ""}
                              onChange={(e) =>
                                setExtraProducts((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, unit: e.target.value } : row)),
                                )
                              }
                              placeholder="misal: box / pack / pcs"
                              className="h-9 text-xs"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                          <div className="space-y-1">
                            <Label className="text-[11px] font-bold">Status Stok</Label>
                            <select
                              value={ep.stockStatus || "ready"}
                              onChange={(e) =>
                                setExtraProducts((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? {
                                          ...row,
                                          stockStatus: e.target.value as UmkmExtraProduct["stockStatus"],
                                        }
                                      : row,
                                  ),
                                )
                              }
                              className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs"
                            >
                              <option value="ready">Siap Kirim</option>
                              <option value="preorder">Pre-Order</option>
                              <option value="limited">Stok Terbatas</option>
                              <option value="out_of_stock">Habis</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px] font-bold">Jumlah Stok</Label>
                            <Input
                              type="number"
                              min={0}
                              value={ep.stockQuantity ?? ""}
                              onChange={(e) =>
                                setExtraProducts((prev) =>
                                  prev.map((row, i) => {
                                    if (i !== idx) return row;
                                    const next = { ...row };
                                    if (e.target.value === "") {
                                      delete next.stockQuantity;
                                    } else {
                                      next.stockQuantity = Number(e.target.value) || 0;
                                    }
                                    return next;
                                  }),
                                )
                              }
                              placeholder="misal: 40"
                              className="h-9 text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px] font-bold">Harga Grosir (Opsional)</Label>
                            <Input
                              value={ep.wholesalePrice || ""}
                              onChange={(e) =>
                                setExtraProducts((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, wholesalePrice: e.target.value } : row)),
                                )
                              }
                              placeholder="misal: Rp15.000 / box"
                              className="h-9 text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px] font-bold">Minimal Kulakan</Label>
                            <Input
                              value={ep.wholesaleMinOrder || ""}
                              onChange={(e) =>
                                setExtraProducts((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, wholesaleMinOrder: e.target.value } : row)),
                                )
                              }
                              placeholder="misal: Min. 10 box"
                              className="h-9 text-xs"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
                          <Input
                            value={ep.description || ""}
                            onChange={(e) =>
                              setExtraProducts((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, description: e.target.value } : row)),
                              )
                            }
                            placeholder="Keterangan singkat produk atau berat kemasan (opsional)"
                            className="h-9 text-xs"
                          />
                          <div className="flex items-center gap-2">
                            {ep.image && (
                              <img
                                src={ep.image}
                                alt={ep.name || `Produk ${idx + 1}`}
                                className="size-9 rounded-lg border border-border object-cover"
                              />
                            )}
                            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-input bg-muted/40 px-3 text-xs font-semibold hover:bg-muted">
                              {uploadingExtraProductIdx === idx ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Upload className="size-3.5 text-primary" />
                              )}
                              <span>{uploadingExtraProductIdx === idx ? "Mengunggah..." : ep.image ? "Ganti Foto" : "Upload Foto"}</span>
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/avif"
                                disabled={uploadingExtraProductIdx === idx}
                                className="sr-only"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  if (f) {
                                    await handleUploadExtraProductPhoto(idx, f);
                                    e.target.value = "";
                                  }
                                }}
                              />
                            </label>
                            {ep.image && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() =>
                                  setExtraProducts((prev) =>
                                    prev.map((row, i) => {
                                      if (i !== idx) return row;
                                      const next = { ...row };
                                      delete next.image;
                                      return next;
                                    }),
                                  )
                                }
                                className="size-8 text-muted-foreground hover:text-destructive"
                                title="Hapus foto produk"
                              >
                                <X className="size-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Kontak WhatsApp & Lokasi */}
              <div className="rounded-2xl border border-border/80 bg-muted/20 p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <div className="grid size-7 place-items-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <MessageCircle className="size-4" />
                  </div>
                  <h3 className="text-xs font-bold text-foreground">Kontak WhatsApp & Lokasi</h3>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="u-wa-phone" className="text-xs font-bold">
                      Nomor WhatsApp
                    </Label>
                    <Input
                      id="u-wa-phone"
                      value={whatsappPhone}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val.includes("http") || val.includes("wa.me") || val.includes("whatsapp")) {
                          setWhatsappPhone(extractWhatsAppNumber(val));
                        } else {
                          setWhatsappPhone(val);
                        }
                      }}
                      placeholder="081234567890"
                      className="font-mono text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="u-maps" className="text-xs font-bold flex items-center gap-1.5">
                      <MapPin className="size-3.5 text-primary" />
                      <span>Alamat Google Maps (Opsional)</span>
                    </Label>
                    <Input
                      id="u-maps"
                      value={mapsUrl}
                      onChange={(e) => setMapsUrl(e.target.value)}
                      placeholder="Tempel link Google Maps di sini jika ada (opsional)"
                      className="text-xs"
                    />
                  </div>
                </div>

                {/* Media Sosial & Toko Online (Opsional) */}
                <div className="border-t border-border/60 pt-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-foreground">Media Sosial &amp; Toko Online (Opsional)</p>
                      <p className="text-[11px] text-muted-foreground">
                        Bisa diisi nama akun (contoh: @kopikreweng) atau link toko jika punya.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSocialLinks((prev) => [...prev, { platform: "Instagram", value: "" }])}
                      className="h-7 gap-1 text-xs"
                    >
                      <Plus className="size-3" /> Tambah Akun / Toko
                    </Button>
                  </div>
                  {socialLinks.map((s, idx) => (
                    <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[11rem_1fr_auto] sm:items-center">
                      <select
                        value={s.platform}
                        onChange={(e) =>
                          setSocialLinks((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, platform: e.target.value } : row)),
                          )
                        }
                        className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-medium"
                      >
                        <option value="Instagram">Instagram</option>
                        <option value="TikTok">TikTok</option>
                        <option value="Facebook">Facebook</option>
                        <option value="Shopee">Shopee</option>
                        <option value="GoFood / Gojek">GoFood / Gojek</option>
                        <option value="GrabFood">GrabFood</option>
                        <option value="Tokopedia">Tokopedia</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                      <Input
                        value={s.value}
                        onChange={(e) =>
                          setSocialLinks((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, value: e.target.value } : row)),
                          )
                        }
                        placeholder="Contoh: @kopikreweng atau https://shopee.co.id/..."
                        className="h-9 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setSocialLinks((prev) => prev.filter((_, i) => i !== idx))}
                        className="size-8 text-muted-foreground hover:text-destructive"
                        aria-label="Hapus media sosial"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Foto Produk Utama (Cover) */}
              <div className="rounded-2xl border border-border/80 bg-muted/20 p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary">
                      <ImageIcon className="size-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-foreground">Foto Produk Utama (Cover)</h3>
                      <p className="text-[11px] text-muted-foreground">
                        Foto sampul yang muncul di kartu katalog dan header detail usaha.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Tunjukkan apa yang sudah ada saja */}
                {image ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-background p-3 shadow-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={image}
                        alt="Foto Produk Utama"
                        className="size-16 sm:size-20 shrink-0 rounded-lg object-cover border border-border"
                      />
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="size-3.5" /> Foto Produk Tersimpan
                        </span>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Foto ini yang aktif muncul sebagai foto utama produk.
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => setImage("")}
                      className="h-8 gap-1.5 text-xs font-semibold shrink-0"
                    >
                      <Trash2 className="size-3.5" /> Hapus Foto
                    </Button>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-border/80 bg-background/50 p-4 text-center text-xs text-muted-foreground">
                    <p className="font-semibold text-foreground">Belum ada foto produk utama.</p>
                  </div>
                )}

                {/* Form Upload Foto Utama */}
                <div className="space-y-2 pt-1">
                  <label className="relative inline-flex items-center gap-2 cursor-pointer rounded-xl border border-primary/30 bg-primary/10 hover:bg-primary/20 px-4 py-2 text-xs font-bold text-primary transition-colors">
                    {isUploadingImage ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Upload className="size-4" />
                    )}
                    <span>{isUploadingImage ? "Mengunggah..." : image ? "Ganti Foto" : "Upload Foto"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/avif"
                      disabled={isUploadingImage}
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          await handleUploadMainPhoto(file);
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>

                  {imageUploadError && (
                    <p className="text-xs text-destructive font-semibold flex items-center gap-1">
                      <AlertCircle className="size-3.5 shrink-0" />
                      <span>{imageUploadError}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Foto Tambahan / Galeri */}
              <div className="rounded-2xl border border-border/80 bg-muted/20 p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary">
                      <ImageIcon className="size-4" />
                    </div>
                    <h3 className="text-xs font-bold text-foreground">Foto Tambahan</h3>
                  </div>
                  <span className="text-xs font-bold text-muted-foreground">
                    {photos.length} foto
                  </span>
                </div>

                {/* Tunjukkan apa yang sudah ada saja */}
                {photos.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {photos.map((photoUrl, idx) => (
                      <div
                        key={idx}
                        className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-border bg-background shadow-sm"
                      >
                        <img
                          src={photoUrl}
                          alt={`Galeri ${idx + 1}`}
                          className="size-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-2">
                          <button
                            type="button"
                            onClick={() => setPhotos(photos.filter((_, i) => i !== idx))}
                            className="inline-flex items-center gap-1 rounded-lg bg-destructive px-2.5 py-1.5 text-[11px] font-bold text-destructive-foreground shadow hover:bg-destructive/90 transition-colors"
                          >
                            <Trash2 className="size-3" /> Hapus
                          </button>
                        </div>
                        <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-mono text-white">
                          #{idx + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">
                    Belum ada foto tambahan.
                  </p>
                )}

                {/* Form Upload Foto Tambahan */}
                <div className="pt-1">
                  <label className="relative inline-flex items-center gap-2 cursor-pointer rounded-xl border border-dashed border-border bg-background hover:bg-muted/50 px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors">
                    {isUploadingAdditional ? (
                      <Loader2 className="size-4 animate-spin text-primary" />
                    ) : (
                      <Plus className="size-4 text-primary" />
                    )}
                    <span>{isUploadingAdditional ? "Mengunggah..." : "+ Upload Foto"}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/webp"
                      disabled={isUploadingAdditional}
                      className="sr-only"
                      onChange={async (e) => {
                        if (e.target.files) {
                          await handleUploadAdditionalPhotos(Array.from(e.target.files));
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Video Dokumentasi Produk */}
              <div className="rounded-2xl border border-border/80 bg-muted/20 p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary">
                      <Film className="size-4" />
                    </div>
                    <h3 className="text-xs font-bold text-foreground">Video Dokumentasi</h3>
                  </div>
                  <span className="text-xs font-bold text-muted-foreground">
                    {videos.length} video
                  </span>
                </div>

                {/* Tunjukkan apa yang sudah ada saja */}
                {videos.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {videos.map((vid, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-3 rounded-xl border border-border bg-background p-3 shadow-sm"
                      >
                        <div className="relative size-16 shrink-0 rounded-lg overflow-hidden bg-muted border border-border">
                          {vid.poster ? (
                            <img
                              src={vid.poster}
                              alt={`Poster video ${idx + 1}`}
                              className="size-full object-cover"
                            />
                          ) : (
                            <div className="size-full grid place-items-center text-muted-foreground">
                              <Film className="size-6" />
                            </div>
                          )}
                          <span className="absolute bottom-1 right-1 grid size-4 place-items-center rounded-full bg-black/75 text-white text-[8px]">
                            ▶
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-foreground">Video Profil #{idx + 1}</p>
                          <a
                            href={vid.src}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                          >
                            <ExternalLink className="size-3" /> Putar Video
                          </a>
                        </div>

                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => setVideos(videos.filter((_, i) => i !== idx))}
                          className="h-8 gap-1 text-xs shrink-0"
                          title="Hapus video ini"
                        >
                          <Trash2 className="size-3.5" /> Hapus
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">
                    Belum ada video.
                  </p>
                )}

                {/* Form Upload Video Baru */}
                <div className="rounded-xl border border-border bg-background p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <Plus className="size-3.5 text-primary" /> Tambah Video Baru
                    </p>
                    <span className="text-[10px] text-muted-foreground">Maks 50MB (MP4, WebM)</span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold">1. Berkas Video (.mp4 / .webm)</Label>
                      <Input
                        type="file"
                        accept="video/mp4,video/webm"
                        disabled={isUploadingVideo}
                        className="text-xs h-9 cursor-pointer"
                        onChange={(e) => setNewVideoFile(e.target.files?.[0] || null)}
                      />
                      {newVideoFile && (
                        <p className="text-[10px] text-muted-foreground truncate">
                          File: {newVideoFile.name} ({(newVideoFile.size / (1024 * 1024)).toFixed(1)} MB)
                        </p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold">2. Poster / Thumbnail Foto (Opsional)</Label>
                      <Input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={isUploadingVideo}
                        className="text-xs h-9 cursor-pointer"
                        onChange={(e) => setNewPosterFile(e.target.files?.[0] || null)}
                      />
                      {newPosterFile && (
                        <p className="text-[10px] text-muted-foreground truncate">
                          Poster: {newPosterFile.name}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                    <Button
                      type="button"
                      disabled={isUploadingVideo || !newVideoFile}
                      onClick={handleUploadAndAddVideo}
                      size="sm"
                      className="h-8 gap-1.5 text-xs font-bold"
                    >
                      {isUploadingVideo ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" /> Mengunggah...
                        </>
                      ) : (
                        <>
                          <Plus className="size-3.5" /> Upload Video
                        </>
                      )}
                    </Button>

                    {videoUploadError && (
                      <p className="text-xs text-destructive font-semibold flex items-center gap-1">
                        <AlertCircle className="size-3.5 shrink-0" />
                        <span>{videoUploadError}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* TAB 2: BAHAN BAKU & OPERASIONAL */}
            <TabsContent value="operasional" className="mt-6 space-y-6 rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-clay">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center gap-2 font-bold text-primary">
                  <Sprout className="size-4" />
                  <span>Kriteria Penilaian: Bahan Baku & Pasokan</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pilihan di bawah otomatis menghitung skor dimensi <strong>Bahan Baku (Materials)</strong>.
                </p>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Asal Pasokan Bahan Baku</Label>
                    <select
                      value={criteria.rawMaterialSource}
                      onChange={(e) =>
                        setCriteria({ ...criteria, rawMaterialSource: e.target.value as any })
                      }
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="desa_klepu">100% Kebun / Petani Desa Klepu (+40)</option>
                      <option value="sebagian_luar">Sebagian Klepu, Sebagian Luar (+25)</option>
                      <option value="luar_desa">Beli Jadi dari Luar Desa (+10)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Kontinuitas Ketersediaan</Label>
                    <select
                      value={criteria.rawMaterialAvailability}
                      onChange={(e) =>
                        setCriteria({ ...criteria, rawMaterialAvailability: e.target.value as any })
                      }
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="melimpah">Melimpah sepanjang tahun (+35)</option>
                      <option value="musiman">Musiman (hanya waktu panen) (+20)</option>
                      <option value="terbatas">Sering terkendala / terbatas (+10)</option>
                    </select>
                  </div>

                  <div className="flex flex-col justify-end space-y-1">
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-input bg-background p-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={criteria.supplierNetwork}
                        onChange={(e) => setCriteria({ ...criteria, supplierNetwork: e.target.checked })}
                        className="rounded text-primary"
                      />
                      <span>Ada jaringan petani tetap (+25)</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center gap-2 font-bold text-primary">
                  <Cog className="size-4" />
                  <span>Kriteria Penilaian: Teknologi & Peralatan</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pilihan di bawah otomatis menghitung skor dimensi <strong>Teknologi (Technology)</strong>.
                </p>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Tingkat Mesin Saat Ini</Label>
                    <select
                      value={criteria.machineryStatus}
                      onChange={(e) => setCriteria({ ...criteria, machineryStatus: e.target.value as any })}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="modern_lengkap">Mesin mekanis modern lengkap (+40)</option>
                      <option value="semi_manual">Semi-manual (ada mesin penunjang) (+28)</option>
                      <option value="manual_tradisional">Tradisional / Manual penuh (+12)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Kesiapan Tenaga Kerja</Label>
                    <select
                      value={criteria.workforceReadiness}
                      onChange={(e) =>
                        setCriteria({ ...criteria, workforceReadiness: e.target.value as any })
                      }
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="terlatih">Terampil & siap tambah kapasitas (+30)</option>
                      <option value="butuh_pelatihan">Perlu pelatihan teknis tambahan (+18)</option>
                      <option value="terbatas">Terbatas keluarga saja (+8)</option>
                    </select>
                  </div>

                  <div className="flex flex-col justify-end space-y-1">
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-input bg-background p-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={criteria.upgradeIdentified}
                        onChange={(e) => setCriteria({ ...criteria, upgradeIdentified: e.target.checked })}
                        className="rounded text-primary"
                      />
                      <span>Kebutuhan alat baru teridentifikasi (+30)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Narasi Operasional */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="u-raw-note" className="text-xs font-bold">Narasi Bahan Baku</Label>
                  <Input
                    id="u-raw-note"
                    value={rawMaterialNote}
                    onChange={(e) => setRawMaterialNote(e.target.value)}
                    placeholder="Contoh: Kopi Liberika dari petani Desa Klepu jaringan kebun Banyu Putih"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="u-machines" className="text-xs font-bold">Mesin yang Dimiliki</Label>
                  <Input
                    id="u-machines"
                    value={ownedMachines}
                    onChange={(e) => setOwnedMachines(e.target.value)}
                    placeholder="Contoh: Mesin pengupas kulit dan pembersih biji kopi"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="u-needed" className="text-xs font-bold">Kebutuhan Alat / Mesin Baru</Label>
                  <Input
                    id="u-needed"
                    value={neededTools}
                    onChange={(e) => setNeededTools(e.target.value)}
                    placeholder="Contoh: Mesin sangrai kapasitas 5kg dan continuous sealer"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="u-workforce" className="text-xs font-bold">Jumlah Tenaga Kerja</Label>
                  <Input
                    id="u-workforce"
                    value={workforceCount}
                    onChange={(e) => setWorkforceCount(e.target.value)}
                    placeholder="Contoh: 5 orang (keluarga & warga sekitar)"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="u-prod-place" className="text-xs font-bold">Tempat Produksi</Label>
                  <Input
                    id="u-prod-place"
                    value={productionPlace}
                    onChange={(e) => setProductionPlace(e.target.value)}
                    placeholder="Contoh: Rumah produksi warga Dusun Banyu Putih, Desa Klepu"
                  />
                </div>
              </div>

              {/* Potensi Desa yang Menopang */}
              <div className="space-y-2 border-t border-border/60 pt-4">
                <Label className="text-xs font-bold">Potensi Desa Klepu yang Menopang Usaha</Label>
                <div className="flex flex-wrap items-center gap-2">
                  {potentials.map((pt, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground"
                    >
                      {pt}
                      <button
                        type="button"
                        onClick={() => setPotentials(potentials.filter((_, i) => i !== idx))}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={newPotentialInput}
                    onChange={(e) => setNewPotentialInput(e.target.value)}
                    onKeyDown={handleAddPotential}
                    placeholder="Tambah potensi desa (misal: Lahan perkebunan kopi milik kelompok tani)... lalu tekan Enter"
                    className="text-xs"
                  />
                  <Button type="button" size="sm" variant="outline" onClick={handleAddPotential}>
                    <Plus className="size-3.5" /> Tambah
                  </Button>
                </div>
              </div>

              {/* Info Tambahan Profil & Operasional */}
              <div className="grid grid-cols-1 gap-4 border-t border-border/60 pt-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold">Keunggulan &amp; Info Profil Tambahan</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setExtraFacts((prev) => [...prev, { label: "", value: "" }])}
                      className="h-7 gap-1 text-xs"
                    >
                      <Plus className="size-3" /> Tambah Baris
                    </Button>
                  </div>
                  {extraFacts.map((ef, idx) => (
                    <div key={idx} className="grid grid-cols-[1fr_1.2fr_auto] gap-1.5 items-center">
                      <Input
                        value={ef.label}
                        onChange={(e) =>
                          setExtraFacts((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)),
                          )
                        }
                        placeholder="Label (misal: Keunggulan bahan)"
                        className="h-8 text-xs"
                      />
                      <Input
                        value={ef.value}
                        onChange={(e) =>
                          setExtraFacts((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)),
                          )
                        }
                        placeholder="Nilai (misal: Tahun 2019)"
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setExtraFacts((prev) => prev.filter((_, i) => i !== idx))}
                        className="size-8 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold">Baris Info Operasional Tambahan</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setExtraOperations((prev) => [...prev, { label: "", value: "" }])}
                      className="h-7 gap-1 text-xs"
                    >
                      <Plus className="size-3" /> Tambah Baris
                    </Button>
                  </div>
                  {extraOperations.map((eo, idx) => (
                    <div key={idx} className="grid grid-cols-[1fr_1.2fr_auto] gap-1.5 items-center">
                      <Input
                        value={eo.label}
                        onChange={(e) =>
                          setExtraOperations((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)),
                          )
                        }
                        placeholder="Label"
                        className="h-8 text-xs"
                      />
                      <Input
                        value={eo.value}
                        onChange={(e) =>
                          setExtraOperations((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)),
                          )
                        }
                        placeholder="Keterangan"
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setExtraOperations((prev) => prev.filter((_, i) => i !== idx))}
                        className="size-8 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </TabsContent>

            {/* TAB 3: PASAR & DISTRIBUSI */}
            <TabsContent value="pasar" className="mt-6 space-y-6 rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-clay">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center gap-2 font-bold text-primary">
                  <Boxes className="size-4" />
                  <span>Kriteria Penilaian: Pasar & Permintaan</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pilihan di bawah otomatis menghitung skor dimensi <strong>Pasar (Market)</strong>.
                </p>

                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold">Frekuensi Permintaan / Penjualan</Label>
                      <select
                        value={criteria.salesDemandStatus}
                        onChange={(e) =>
                          setCriteria({ ...criteria, salesDemandStatus: e.target.value as any })
                        }
                        className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                      >
                        <option value="rutin">Rutin aktif tiap minggu/bulan (+35)</option>
                        <option value="pesanan_saja">Hanya ada saat ada pesanan musiman (+20)</option>
                        <option value="belum_stabil">Belum stabil / pasar belum terbentuk (+10)</option>
                      </select>
                    </div>

                    <div className="flex flex-col justify-end space-y-1">
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-input bg-background p-2 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={criteria.clearTargetMarket}
                          onChange={(e) =>
                            setCriteria({ ...criteria, clearTargetMarket: e.target.checked })
                          }
                          className="rounded text-primary"
                        />
                        <span>Target konsumen spesifik sudah jelas (+30)</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <Label className="text-[11px] font-semibold">Kanal Penjualan Aktif (Multi-pilihan)</Label>
                    <div className="mt-1.5 flex flex-wrap gap-2 text-xs">
                      {[
                        { id: "wisata", label: "Wisatawan / Kios Goa Maria" },
                        { id: "oleh_oleh", label: "Pusat Oleh-Oleh Ponorogo" },
                        { id: "online", label: "WhatsApp & Marketplace" },
                        { id: "reseller", label: "Jaringan Reseller Antarkota" },
                        { id: "kafe", label: "Kafe / Konsinyasi Warung" },
                      ].map((ch) => {
                        const checked = criteria.marketChannels.includes(ch.id);
                        return (
                          <label
                            key={ch.id}
                            className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition-all ${
                              checked
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-background text-muted-foreground hover:border-primary/50"
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="hidden"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setCriteria({
                                    ...criteria,
                                    marketChannels: [...criteria.marketChannels, ch.id],
                                  });
                                } else {
                                  setCriteria({
                                    ...criteria,
                                    marketChannels: criteria.marketChannels.filter((c) => c !== ch.id),
                                  });
                                }
                              }}
                            />
                            <span>{ch.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center gap-2 font-bold text-primary">
                  <Truck className="size-4" />
                  <span>Kriteria Penilaian: Kemasan & Distribusi</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pilihan di bawah otomatis menghitung skor dimensi <strong>Distribusi (Distribution)</strong>.
                </p>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Standar Kemasan</Label>
                    <select
                      value={criteria.packagingType}
                      onChange={(e) => setCriteria({ ...criteria, packagingType: e.target.value as any })}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="pouch_segel_label">Pouch/Ziplock bersegel & label rapi (+35)</option>
                      <option value="plastik_segel">Plastik tebal bersegel sealer (+25)</option>
                      <option value="plastik_biasa">Plastik polos tali/staples (+10)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Masa Simpan / Kadaluarsa</Label>
                    <select
                      value={criteria.productShelfLife}
                      onChange={(e) =>
                        setCriteria({ ...criteria, productShelfLife: e.target.value as any })
                      }
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="gt_6m">&gt; 6 Bulan (Sangat aman luar kota) (+35)</option>
                      <option value="3_6m">3 – 6 Bulan (+28)</option>
                      <option value="1_3m">1 – 3 Bulan (+18)</option>
                      <option value="lt_1m">&lt; 1 Bulan (Harus cepat saji) (+10)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Akses Logistik Pengiriman</Label>
                    <select
                      value={criteria.deliveryAccess}
                      onChange={(e) => setCriteria({ ...criteria, deliveryAccess: e.target.value as any })}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="ada_armada_ekspedisi">Armada sendiri + dekat ekspedisi (+30)</option>
                      <option value="ekspedisi_saja">Bisa kirim lewat kurir / ekspedisi (+20)</option>
                      <option value="lokal_saja">Hanya antar lokal desa (+10)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Rincian Target Pasar */}
              <div className="space-y-2">
                <Label className="text-xs font-bold">Daftar Segmen Target Pasar</Label>
                <div className="flex flex-wrap items-center gap-2">
                  {marketTargets.map((t, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground"
                    >
                      {t}
                      <button
                        type="button"
                        onClick={() => setMarketTargets(marketTargets.filter((_, i) => i !== idx))}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={newTargetInput}
                    onChange={(e) => setNewTargetInput(e.target.value)}
                    onKeyDown={handleAddTarget}
                    placeholder="Tambah target konsumen (misal: Rombongan ziarah wisata Goa Maria)... lalu tekan Enter"
                    className="text-xs"
                  />
                  <Button type="button" size="sm" variant="outline" onClick={handleAddTarget}>
                    <Plus className="size-3.5" /> Tambah
                  </Button>
                </div>
              </div>

              {/* Narasi Pasar & Penjualan */}
              <div className="grid grid-cols-1 gap-4 border-t border-border/60 pt-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="u-weekly-sales" className="text-xs font-bold">Volume Penjualan Rutin</Label>
                  <Input
                    id="u-weekly-sales"
                    value={weeklySales}
                    onChange={(e) => setWeeklySales(e.target.value)}
                    placeholder="Contoh: 25–30 bungkus per minggu"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="u-largest-order" className="text-xs font-bold">Pesanan Terbesar yang Pernah Diterima</Label>
                  <Input
                    id="u-largest-order"
                    value={largestOrder}
                    onChange={(e) => setLargestOrder(e.target.value)}
                    placeholder="Contoh: 120 bungkus untuk acara instansi"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="u-market-text" className="text-xs font-bold">Gambaran Konsumen Utama & Tempat Jual</Label>
                  <Textarea
                    id="u-market-text"
                    rows={2}
                    value={marketText}
                    onChange={(e) => setMarketText(e.target.value)}
                    placeholder="Wisatawan lokal, toko oleh-oleh Ponorogo, dan pesanan langsung..."
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="u-market-note" className="text-xs font-bold">Catatan Pasar Tambahan (Opsional)</Label>
                  <Input
                    id="u-market-note"
                    value={marketNote}
                    onChange={(e) => setMarketNote(e.target.value)}
                    placeholder="Contoh: Permintaan meningkat menjelang libur sekolah & hari raya."
                  />
                </div>
              </div>
            </TabsContent>

            {/* TAB 4: KEUANGAN, INVESTASI & PELUANG */}
            <TabsContent value="investasi" className="mt-6 space-y-6 rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-clay">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center gap-2 font-bold text-primary">
                  <Wallet className="size-4" />
                  <span>Kriteria Penilaian: Keuangan & Legalitas</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pilihan di bawah otomatis menghitung skor dimensi <strong>Keuangan (Finance)</strong>.
                </p>

                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold">Pencatatan Keuangan</Label>
                      <select
                        value={criteria.bookkeeping}
                        onChange={(e) => setCriteria({ ...criteria, bookkeeping: e.target.value as any })}
                        className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                      >
                        <option value="digital_rapi">Pembukuan teratur / digital (+35)</option>
                        <option value="buku_kas_manual">Buku kas manual / catatan sederhana (+20)</option>
                        <option value="belum_ada">Belum ada catatan tertulis (+5)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold">Perhitungan HPP & Margin</Label>
                      <select
                        value={criteria.costCalculation}
                        onChange={(e) =>
                          setCriteria({ ...criteria, costCalculation: e.target.value as any })
                        }
                        className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                      >
                        <option value="hpp_terhitung">HPP sudah terhitung per kemasan (+30)</option>
                        <option value="perkiraan_kasar">Masih perkiraan kasar (+15)</option>
                        <option value="belum_tahu">Belum pernah menghitung HPP (+5)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <Label className="text-[11px] font-semibold">Legalitas & Sertifikasi yang Dimiliki</Label>
                    <div className="mt-1.5 flex flex-wrap gap-2 text-xs">
                      {["NIB", "P-IRT", "Halal", "BPOM"].map((lic) => {
                        const checked = criteria.licenses.includes(lic);
                        return (
                          <label
                            key={lic}
                            className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition-all ${
                              checked
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-background text-muted-foreground hover:border-primary/50"
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="hidden"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setCriteria({ ...criteria, licenses: [...criteria.licenses, lic] });
                                } else {
                                  setCriteria({
                                    ...criteria,
                                    licenses: criteria.licenses.filter((l) => l !== lic),
                                  });
                                }
                              }}
                            />
                            <span>{lic}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Kebutuhan Investasi & Alokasi */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="u-inv" className="text-xs font-bold">Total Kebutuhan Modal Indikatif *</Label>
                  <Input
                    id="u-inv"
                    value={investment}
                    onChange={(e) => setInvestment(e.target.value)}
                    placeholder="Contoh: Rp20–28 juta"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="u-roi" className="text-xs font-bold">Estimasi ROI & Payback</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={roiPercent}
                      onChange={(e) => setRoiPercent(e.target.value)}
                      placeholder="ROI: ±35–45% per thn"
                      className="text-xs"
                    />
                    <Input
                      value={roiPayback}
                      onChange={(e) => setRoiPayback(e.target.value)}
                      placeholder="Balik modal: ±2 thn"
                      className="text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="u-roi-basis" className="text-xs font-bold">Dasar Perkiraan Balik Modal</Label>
                  <Input
                    id="u-roi-basis"
                    value={roiBasis}
                    onChange={(e) => setRoiBasis(e.target.value)}
                    placeholder="Contoh: Berdasarkan estimasi penjualan 500 pack/bulan setelah penambahan alat."
                    className="text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold">Rincian Penggunaan Dana (Alokasi Modal)</Label>
                <div className="flex flex-wrap items-center gap-2">
                  {investmentUses.map((use, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground"
                    >
                      {use}
                      <button
                        type="button"
                        onClick={() => setInvestmentUses(investmentUses.filter((_, i) => i !== idx))}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={newUseInput}
                    onChange={(e) => setNewUseInput(e.target.value)}
                    onKeyDown={handleAddUse}
                    placeholder="Tambah pos alokasi (misal: Mesin sangrai 5kg, Sealer otomatis)... tekan Enter"
                    className="text-xs"
                  />
                  <Button type="button" size="sm" variant="outline" onClick={handleAddUse}>
                    <Plus className="size-3.5" /> Tambah
                  </Button>
                </div>
              </div>

              {/* Peluang Produk Turunan */}
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="u-opp-ctx" className="text-xs font-bold">Pengantar Peluang Pengembangan</Label>
                  <Textarea
                    id="u-opp-ctx"
                    rows={2}
                    value={opportunityContext}
                    onChange={(e) => setOpportunityContext(e.target.value)}
                    placeholder="Ceritakan konteks kenapa produk turunan ini menjanjikan..."
                    className="text-xs"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold">Peluang Produk Turunan & Paket Usaha</Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAddOpportunity}
                    className="h-7 gap-1 text-xs"
                  >
                    <Plus className="size-3" /> Tambah Peluang
                  </Button>
                </div>

                {opportunities.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">Belum ada paket peluang yang ditambahkan.</p>
                ) : (
                  <div className="space-y-3">
                    {opportunities.map((opp, idx) => (
                      <div
                        key={idx}
                        className="relative rounded-2xl border border-border bg-card p-4 shadow-sm space-y-2"
                      >
                        <button
                          type="button"
                          onClick={() => handleRemoveOpportunity(idx)}
                          className="absolute right-3 top-3 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pr-6">
                          <div>
                            <Label className="text-[10px] font-bold">Nama Peluang</Label>
                            <Input
                              value={opp.name}
                              onChange={(e) => handleOpportunityChange(idx, "name", e.target.value)}
                              placeholder="Misal: Drip Bag Kopi / Hampers"
                              className="h-8 text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <Label className="text-[10px] font-bold">Kebutuhan Modal</Label>
                            <Input
                              value={opp.investment}
                              onChange={(e) => handleOpportunityChange(idx, "investment", e.target.value)}
                              placeholder="Misal: Rp5–12 juta"
                              className="h-8 text-xs"
                            />
                          </div>
                        </div>

                        <div>
                          <Label className="text-[10px] font-bold">Uraian Peluang</Label>
                          <Input
                            value={opp.detail}
                            onChange={(e) => handleOpportunityChange(idx, "detail", e.target.value)}
                            placeholder="Deskripsi produk turunan untuk wisatawan..."
                            className="h-8 text-xs"
                          />
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold">
                            <input
                              type="checkbox"
                              checked={opp.recommended || false}
                              onChange={(e) => handleOpportunityChange(idx, "recommended", e.target.checked)}
                              className="rounded text-primary"
                            />
                            <span className="text-primary font-bold">Beri badge Rekomendasi</span>
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Tantangan, Solusi & Langkah Selanjutnya */}
              <div className="grid grid-cols-1 gap-4 border-t border-border/60 pt-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label className="text-xs font-bold">Tantangan Saat Ini</Label>
                  <ul className="space-y-1.5">
                    {risks.map((r, idx) => (
                      <li key={idx} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs">
                        <span>{r}</span>
                        <button
                          type="button"
                          onClick={() => setRisks(risks.filter((_, i) => i !== idx))}
                          className="text-muted-foreground hover:text-destructive shrink-0"
                        >
                          <X className="size-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-1.5">
                    <Input
                      value={newRiskInput}
                      onChange={(e) => setNewRiskInput(e.target.value)}
                      onKeyDown={handleAddRisk}
                      placeholder="Tambah tantangan..."
                      className="h-8 text-xs"
                    />
                    <Button type="button" size="sm" variant="outline" onClick={handleAddRisk} className="h-8 px-2.5">
                      <Plus className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold">Solusi yang Dijalankan</Label>
                  <ul className="space-y-1.5">
                    {mitigations.map((m, idx) => (
                      <li key={idx} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs">
                        <span>{m}</span>
                        <button
                          type="button"
                          onClick={() => setMitigations(mitigations.filter((_, i) => i !== idx))}
                          className="text-muted-foreground hover:text-destructive shrink-0"
                        >
                          <X className="size-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-1.5">
                    <Input
                      value={newMitigationInput}
                      onChange={(e) => setNewMitigationInput(e.target.value)}
                      onKeyDown={handleAddMitigation}
                      placeholder="Tambah solusi..."
                      className="h-8 text-xs"
                    />
                    <Button type="button" size="sm" variant="outline" onClick={handleAddMitigation} className="h-8 px-2.5">
                      <Plus className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold">Rencana Langkah Selanjutnya</Label>
                  <ul className="space-y-1.5">
                    {prerequisites.map((pr, idx) => (
                      <li key={idx} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs">
                        <span>{pr}</span>
                        <button
                          type="button"
                          onClick={() => setPrerequisites(prerequisites.filter((_, i) => i !== idx))}
                          className="text-muted-foreground hover:text-destructive shrink-0"
                        >
                          <X className="size-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-1.5">
                    <Input
                      value={newPrerequisiteInput}
                      onChange={(e) => setNewPrerequisiteInput(e.target.value)}
                      onKeyDown={handleAddPrerequisite}
                      placeholder="Tambah rencana..."
                      className="h-8 text-xs"
                    />
                    <Button type="button" size="sm" variant="outline" onClick={handleAddPrerequisite} className="h-8 px-2.5">
                      <Plus className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Tim Pengelola & Penguatan Berikutnya */}
              <div className="grid grid-cols-1 gap-4 border-t border-border/60 pt-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold flex items-center gap-1.5">
                      <Users className="size-3.5 text-primary" /> Siapa yang Menjalankan
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setRoles((prev) => [...prev, { label: "", value: "" }])}
                      className="h-7 gap-1 text-xs"
                    >
                      <Plus className="size-3" /> Tambah Peran
                    </Button>
                  </div>
                  {roles.map((r, idx) => (
                    <div key={idx} className="grid grid-cols-[1fr_1.2fr_auto] items-center gap-1.5">
                      <Input
                        value={r.label}
                        onChange={(e) =>
                          setRoles((prev) => prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row)))
                        }
                        placeholder="Peran (misal: Pemilik Usaha)"
                        className="h-8 text-xs"
                      />
                      <Input
                        value={r.value}
                        onChange={(e) =>
                          setRoles((prev) => prev.map((row, i) => (i === idx ? { ...row, value: e.target.value } : row)))
                        }
                        placeholder="Tugas / Keterangan"
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setRoles((prev) => prev.filter((_, i) => i !== idx))}
                        className="size-8 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold flex items-center gap-1.5">
                    <ListChecks className="size-3.5 text-primary" /> Penguatan Berikutnya
                  </Label>
                  <ul className="space-y-1.5">
                    {gaps.map((g, idx) => (
                      <li key={idx} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs">
                        <span>{g}</span>
                        <button
                          type="button"
                          onClick={() => setGaps(gaps.filter((_, i) => i !== idx))}
                          className="text-muted-foreground hover:text-destructive shrink-0"
                        >
                          <X className="size-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-1.5">
                    <Input
                      value={newGapInput}
                      onChange={(e) => setNewGapInput(e.target.value)}
                      onKeyDown={handleAddGap}
                      placeholder="Tambah catatan penguatan usaha..."
                      className="h-8 text-xs"
                    />
                    <Button type="button" size="sm" variant="outline" onClick={handleAddGap} className="h-8 px-2.5">
                      <Plus className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* TAB 5: SKOR & PRIORITAS LIVE */}
            <TabsContent value="scoring" className="mt-6 space-y-6 rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-clay">
              {/* Live Score Dashboard Card */}
              <div className="rounded-3xl border border-primary/20 bg-gradient-to-br from-card via-card to-primary/5 p-6 shadow-clay">
                <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                      <Sparkles className="size-3.5" /> Hasil Penilaian Otomatis
                    </span>
                    <h3 className="font-display text-2xl font-extrabold text-foreground">{liveVerdict}</h3>
                    <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
                      {livePrioritySummary}
                    </p>
                  </div>

                  {/* Circular Score Badge */}
                  <div className="flex items-center gap-4">
                    <div className="grid size-24 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-clay">
                      <div className="text-center">
                        <span className="font-display text-3xl font-black">{liveTotal}</span>
                        <span className="block text-[10px] font-bold opacity-80">/ 100</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 5-pillar breakdown */}
                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-5 border-t border-border/80 pt-5">
                  <div className="rounded-2xl bg-background p-3 text-center border border-border/60">
                    <Sprout className="mx-auto size-5 text-emerald-600 dark:text-emerald-400" />
                    <span className="mt-1 block text-[11px] font-semibold text-muted-foreground">Bahan Baku</span>
                    <strong className="font-display text-xl font-bold text-foreground">{calculatedScore.materials}</strong>
                  </div>

                  <div className="rounded-2xl bg-background p-3 text-center border border-border/60">
                    <Boxes className="mx-auto size-5 text-blue-600 dark:text-blue-400" />
                    <span className="mt-1 block text-[11px] font-semibold text-muted-foreground">Pasar</span>
                    <strong className="font-display text-xl font-bold text-foreground">{calculatedScore.market}</strong>
                  </div>

                  <div className="rounded-2xl bg-background p-3 text-center border border-border/60">
                    <Truck className="mx-auto size-5 text-purple-600 dark:text-purple-400" />
                    <span className="mt-1 block text-[11px] font-semibold text-muted-foreground">Distribusi</span>
                    <strong className="font-display text-xl font-bold text-foreground">{calculatedScore.distribution}</strong>
                  </div>

                  <div className="rounded-2xl bg-background p-3 text-center border border-border/60">
                    <Wallet className="mx-auto size-5 text-amber-600 dark:text-amber-400" />
                    <span className="mt-1 block text-[11px] font-semibold text-muted-foreground">Keuangan</span>
                    <strong className="font-display text-xl font-bold text-foreground">{calculatedScore.finance}</strong>
                  </div>

                  <div className="rounded-2xl bg-background p-3 text-center border border-border/60">
                    <Cog className="mx-auto size-5 text-rose-600 dark:text-rose-400" />
                    <span className="mt-1 block text-[11px] font-semibold text-muted-foreground">Teknologi</span>
                    <strong className="font-display text-xl font-bold text-foreground">{calculatedScore.technology}</strong>
                  </div>
                </div>
              </div>

              {/* Manual Override switch */}
              <div className="rounded-2xl border border-border/80 bg-background p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-foreground">Kustomisasi Skor Manual</span>
                    <p className="text-[11px] text-muted-foreground">
                      Aktifkan toggle ini jika Anda ingin menyesuaikan nilai angka secara langsung tanpa memakai formula otomatis.
                    </p>
                  </div>
                  <Switch
                    checked={isManualScoreOverride}
                    onCheckedChange={setIsManualScoreOverride}
                  />
                </div>

                {isManualScoreOverride && (
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-5 border-t border-border pt-4">
                    <div>
                      <Label className="text-[10px] font-bold">Bahan Baku (0-100)</Label>
                      <Input
                        type="number"
                        min={10}
                        max={100}
                        value={manualScore.materials}
                        onChange={(e) =>
                          setManualScore({ ...manualScore, materials: Number(e.target.value) || 0 })
                        }
                        className="h-8 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] font-bold">Pasar (0-100)</Label>
                      <Input
                        type="number"
                        min={10}
                        max={100}
                        value={manualScore.market}
                        onChange={(e) =>
                          setManualScore({ ...manualScore, market: Number(e.target.value) || 0 })
                        }
                        className="h-8 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] font-bold">Distribusi (0-100)</Label>
                      <Input
                        type="number"
                        min={10}
                        max={100}
                        value={manualScore.distribution}
                        onChange={(e) =>
                          setManualScore({ ...manualScore, distribution: Number(e.target.value) || 0 })
                        }
                        className="h-8 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] font-bold">Keuangan (0-100)</Label>
                      <Input
                        type="number"
                        min={10}
                        max={100}
                        value={manualScore.finance}
                        onChange={(e) =>
                          setManualScore({ ...manualScore, finance: Number(e.target.value) || 0 })
                        }
                        className="h-8 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] font-bold">Teknologi (0-100)</Label>
                      <Input
                        type="number"
                        min={10}
                        max={100}
                        value={manualScore.technology}
                        onChange={(e) =>
                          setManualScore({ ...manualScore, technology: Number(e.target.value) || 0 })
                        }
                        className="h-8 text-xs font-bold"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Urutan Prioritas Pengembangan Desa */}
              <div className="rounded-2xl border border-border/80 bg-background p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Target className="size-4 text-primary" />
                  <span className="text-xs font-bold text-foreground">Urutan Pengembangan Desa (Opsional)</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor="u-prio-rank" className="text-[11px] font-semibold">Urutan Prioritas Ke-</Label>
                    <Input
                      id="u-prio-rank"
                      type="number"
                      min={1}
                      value={priorityRank}
                      onChange={(e) => setPriorityRank(e.target.value)}
                      placeholder="misal: 1"
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="u-prio-total" className="text-[11px] font-semibold">Dari Total Peluang Desa</Label>
                    <Input
                      id="u-prio-total"
                      type="number"
                      min={1}
                      value={priorityTotal}
                      onChange={(e) => setPriorityTotal(e.target.value)}
                      placeholder="misal: 7"
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-3">
                    <Label htmlFor="u-prio-summary" className="text-[11px] font-semibold">
                      Ringkasan Prioritas (Kosongkan untuk pakai ringkasan otomatis)
                    </Label>
                    <Input
                      id="u-prio-summary"
                      value={customPrioritySummary}
                      onChange={(e) => setCustomPrioritySummary(e.target.value)}
                      placeholder={livePrioritySummary}
                      className="h-9 text-xs"
                    />
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>

        {/* Sticky floating bottom action bar */}
        <div className="sticky bottom-4 z-40 mt-8 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-border/80 bg-background/95 p-4 shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">
              <Sparkles className="size-4" />
              <span>Skor Total: <strong>{liveTotal}</strong>/100</span>
            </div>
            <span className="hidden sm:inline-block text-xs font-semibold text-muted-foreground">
              Status Kelayakan: <strong className="text-foreground">{liveVerdict}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button type="button" variant="outline" size="sm" onClick={handleBack} disabled={isSaving} className="h-9 font-semibold">
              Batal
            </Button>
            <Button type="submit" variant="clay" size="sm" disabled={isSaving} className="h-9 gap-2 font-bold">
              <Save className="size-4" />
              {isSaving ? "Menyimpan Data..." : isEditing ? "Simpan Perubahan UMKM" : "Terbitkan UMKM"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

export { AdminUmkmEditor as AdminUmkmDialog };
