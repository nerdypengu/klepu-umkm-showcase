import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { createUploadTargetServerFn } from "@/lib/upload.functions";
import {
  DEFAULT_SITE_SETTINGS,
  fetchSiteSettings,
  type SiteSettings,
} from "@/lib/site-settings.functions";
import { AdminUmkmEditor, type AdminUmkmStats } from "@/components/admin-umkm-dialog";
import { AdminMinatDetailDialog } from "@/components/admin-minat-detail-dialog";
import { AdminMinatFormDialog } from "@/components/admin-minat-form-dialog";
import { AdminWholesaleFormDialog } from "@/components/admin-wholesale-form-dialog";
import { AdminPotentialFormDialog } from "@/components/admin-potential-form-dialog";
import { AdminPotentialInterestFormDialog } from "@/components/admin-potential-interest-form-dialog";
import { AdminContactActions } from "@/components/admin-contact-actions";
import { downloadCsv } from "@/lib/csv-export";
import { fetchUmkmList } from "@/lib/umkm.functions";
import { scoreTotal, type Umkm } from "@/lib/umkm-data";
import {
  getAdminDashboardStatsServerFn,
  getAdminMinatListServerFn,
  getAdminWholesaleListServerFn,
  getAdminPotentialInterestsServerFn,
  getAdminPotentialsListServerFn,
  adminCreateMinatServerFn,
  adminUpdateMinatServerFn,
  adminDeleteMinatServerFn,
  adminCreateWholesaleServerFn,
  adminUpdateWholesaleServerFn,
  adminDeleteWholesaleServerFn,
  adminSavePotentialServerFn,
  adminDeletePotentialServerFn,
  adminCreatePotentialInterestServerFn,
  adminUpdatePotentialInterestServerFn,
  updatePotentialInterestStatusServerFn,
  adminDeletePotentialInterestServerFn,
  updateMinatStatusServerFn,
  updateWholesaleStatusServerFn,
  saveUmkmServerFn,
  deleteUmkmServerFn,
  adminSaveSiteSettingsServerFn,
  type AdminDashboardStats,
  type AdminMinatItem,
  type AdminMinatMutationInput,
  type AdminPotentialItem,
  type AdminPotentialMutationInput,
  type AdminPotentialInterestItem,
  type AdminPotentialInterestMutationInput,
  type AdminWholesaleItem,
  type AdminWholesaleMutationInput,
} from "@/lib/admin.functions";
import {
  ShieldCheck,
  Briefcase,
  TrendingUp,
  MessageSquare,
  Search,
  Filter,
  Building2,
  ExternalLink,
  Phone,
  RefreshCw,
  FileText,
  Download,
  Package,
  Mail,
  Store,
  Edit3,
  Trash2,
  Plus,
  Eye,
  Sprout,
  Lightbulb,
  Settings,
  Save,
  ImagePlus,
  Loader2,
} from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Dashboard Pengelola — Lapak UMKM Desa Klepu" },
    ],
  }),
  component: AdminDashboardPage,
});

function AdminDashboardPage() {
  const { isLoggedIn, isAdmin, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = React.useState<"overview" | "minat" | "grosir" | "peluang" | "umkm" | "settings">("overview");
  const [minatSubTab, setMinatSubTab] = React.useState<"investasi" | "peluang">("investasi");
  const [stats, setStats] = React.useState<AdminDashboardStats | null>(null);
  const [minats, setMinats] = React.useState<AdminMinatItem[]>([]);
  const [wholesales, setWholesales] = React.useState<AdminWholesaleItem[]>([]);
  const [potentialInterests, setPotentialInterests] = React.useState<AdminPotentialInterestItem[]>([]);
  const [potentials, setPotentials] = React.useState<AdminPotentialItem[]>([]);
  const [umkms, setUmkms] = React.useState<Umkm[]>([]);
  const [siteSettings, setSiteSettings] = React.useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [isSavingSettings, setIsSavingSettings] = React.useState(false);
  const [isUploadingFavicon, setIsUploadingFavicon] = React.useState(false);
  const faviconInputRef = React.useRef<HTMLInputElement>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isUpdatingStatus, setIsUpdatingStatus] = React.useState<string | null>(null);

  // Filters
  const [searchMinat, setSearchMinat] = React.useState("");
  const [filterMinatStatus, setFilterMinatStatus] = React.useState<string>("all");
  const [searchWholesale, setSearchWholesale] = React.useState("");
  const [filterWholesaleStatus, setFilterWholesaleStatus] = React.useState<string>("all");
  const [searchPotential, setSearchPotential] = React.useState("");
  const [filterPotentialStatus, setFilterPotentialStatus] = React.useState<string>("all");
  const [searchUmkm, setSearchUmkm] = React.useState("");
  const [filterUmkmCategory, setFilterUmkmCategory] = React.useState<string>("all");

  // UMKM CRUD page state (1 halaman penuh)
  const [isEditingUmkm, setIsEditingUmkm] = React.useState(false);
  const [editingUmkm, setEditingUmkm] = React.useState<Partial<Umkm> | null>(null);
  const [isSavingUmkm, setIsSavingUmkm] = React.useState(false);
  const [umkmFormError, setUmkmFormError] = React.useState<string | null>(null);

  // Minat Detail & CRUD modal state
  const [selectedMinat, setSelectedMinat] = React.useState<AdminMinatItem | null>(null);
  const [isMinatFormOpen, setIsMinatFormOpen] = React.useState(false);
  const [editingMinat, setEditingMinat] = React.useState<AdminMinatItem | null>(null);
  const [isSavingMinat, setIsSavingMinat] = React.useState(false);

  // Wholesale CRUD modal state
  const [isWholesaleFormOpen, setIsWholesaleFormOpen] = React.useState(false);
  const [editingWholesale, setEditingWholesale] = React.useState<AdminWholesaleItem | null>(null);
  const [isSavingWholesale, setIsSavingWholesale] = React.useState(false);

  // Peluang & Minat Peluang CRUD modal state
  const [isPotentialFormOpen, setIsPotentialFormOpen] = React.useState(false);
  const [editingPotential, setEditingPotential] = React.useState<AdminPotentialItem | null>(null);
  const [isSavingPotential, setIsSavingPotential] = React.useState(false);

  const [isPotentialInterestFormOpen, setIsPotentialInterestFormOpen] = React.useState(false);
  const [editingPotentialInterest, setEditingPotentialInterest] = React.useState<AdminPotentialInterestItem | null>(null);
  const [isSavingPotentialInterest, setIsSavingPotentialInterest] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const [statsRes, minatsRes, wholesalesRes, interestsRes, potentialsRes, umkmList, loadedSettings] =
        await Promise.all([
          getAdminDashboardStatsServerFn(),
          getAdminMinatListServerFn(),
          getAdminWholesaleListServerFn(),
          getAdminPotentialInterestsServerFn(),
          getAdminPotentialsListServerFn(),
          fetchUmkmList().catch(() => []),
          fetchSiteSettings().catch(() => DEFAULT_SITE_SETTINGS),
        ]);

      if (statsRes.success && statsRes.stats) setStats(statsRes.stats);
      if (minatsRes.success && minatsRes.minats) setMinats(minatsRes.minats);
      if (wholesalesRes.success && wholesalesRes.requests) setWholesales(wholesalesRes.requests);
      if (interestsRes.success && interestsRes.interests) setPotentialInterests(interestsRes.interests);
      if (potentialsRes.success && potentialsRes.potentials) setPotentials(potentialsRes.potentials);
      if (umkmList) setUmkms(umkmList);
      if (loadedSettings) setSiteSettings(loadedSettings);
    } catch (e) {
      console.error("Error loading admin data:", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteSettings.siteName.trim()) {
      toast.error("Nama website tidak boleh kosong");
      return;
    }
    setIsSavingSettings(true);
    try {
      const cleaned: SiteSettings = {
        ...siteSettings,
        siteName: siteSettings.siteName.trim(),
        siteTagline: siteSettings.siteTagline.trim(),
        villageWebsiteUrl: siteSettings.villageWebsiteUrl.trim() || DEFAULT_SITE_SETTINGS.villageWebsiteUrl,
        adminWhatsapp: siteSettings.adminWhatsapp.trim(),
        adminEmail: siteSettings.adminEmail.trim(),
        villageAddress: siteSettings.villageAddress.trim(),
        footerDescription: siteSettings.footerDescription.trim(),
        socialLinks: siteSettings.socialLinks
          .map((s) => ({ platform: s.platform.trim() || "Instagram", value: s.value.trim() }))
          .filter((s) => s.value.length > 0),
      };
      const res = await adminSaveSiteSettingsServerFn({ data: { settings: cleaned } });
      if (res.success) {
        setSiteSettings(cleaned);
        if (typeof document !== "undefined") {
          const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
          if (iconLink) {
            iconLink.href = cleaned.faviconUrl || "/favicon.png";
          }
        }
        toast.success("Pengaturan website berhasil disimpan!");
      } else {
        toast.error("Gagal menyimpan pengaturan website", {
          description: res.error || "Terjadi kesalahan pada server",
        });
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan pengaturan website");
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleUploadFavicon = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsUploadingFavicon(true);
    try {
      const targetRes = await createUploadTargetServerFn({
        data: {
          kind: "umkm-media",
          contentType: file.type,
          size: file.size,
          prefix: "favicon",
        },
      });
      if (!targetRes.success || !targetRes.target) {
        toast.error(targetRes.error || "Gagal menyiapkan unggahan ikon.");
        return;
      }

      const { error: uploadErr } = await supabase.storage
        .from(targetRes.target.bucket)
        .uploadToSignedUrl(targetRes.target.path, targetRes.target.uploadToken, file);

      if (uploadErr) {
        toast.error(`Gagal mengunggah ikon: ${uploadErr.message}`);
        return;
      }

      setSiteSettings((prev) => ({ ...prev, faviconUrl: targetRes.target!.publicUrl }));
      toast.success("Ikon berhasil diunggah. Klik 'Simpan Pengaturan Website' untuk menerapkan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Terjadi kesalahan saat mengunggah ikon.");
    } finally {
      setIsUploadingFavicon(false);
    }
  };

  React.useEffect(() => {
    if (!authLoading) {
      if (!isLoggedIn || !isAdmin) {
        navigate({ to: "/login" });
      } else {
        loadData();
      }
    }
  }, [authLoading, isLoggedIn, isAdmin, navigate, loadData]);

  const handleUpdateStatus = async (minatId: string, newStatus: string) => {
    setIsUpdatingStatus(minatId);
    try {
      const res = await updateMinatStatusServerFn({ data: { minatId, status: newStatus } });
      if (res.success) {
        setMinats((prev) =>
          prev.map((item) =>
            item.id === minatId ? { ...item, status: newStatus as AdminMinatItem["status"] } : item,
          ),
        );
      }
    } catch (e) {
      console.error("Failed to update status:", e);
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handleSaveMinatNotes = async (minatId: string, status: string, notes: string) => {
    setIsUpdatingStatus(minatId);
    try {
      const res = await updateMinatStatusServerFn({
        data: {
          minatId,
          status,
          adminNotes: notes,
        },
      });
      if (res.success) {
        setMinats((prev) =>
          prev.map((item) =>
            item.id === minatId ? { ...item, status: status as AdminMinatItem["status"], adminNotes: notes } : item,
          ),
        );
        if (selectedMinat?.id === minatId) {
          setSelectedMinat((prev) => (prev ? { ...prev, status: status as AdminMinatItem["status"], adminNotes: notes } : null));
        }
        toast.success("Status minat berhasil diperbarui", {
          description: `Status diubah menjadi: ${status.replace(/_/g, " ")}`,
        });
      } else {
        toast.error("Gagal memperbarui status minat", {
          description: res.error || "Terjadi kesalahan pada server",
        });
      }
    } catch (e) {
      console.error("Gagal update status & catatan:", e);
      toast.error("Terjadi kesalahan saat memperbarui status minat");
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handleSaveUmkm = async (formData: Partial<Umkm>) => {
    setIsSavingUmkm(true);
    setUmkmFormError(null);
    try {
      const res = await saveUmkmServerFn({
        data: {
          umkm: formData,
        },
      });
      if (res.success) {
        setIsEditingUmkm(false);
        setEditingUmkm(null);
        const updated = await fetchUmkmList();
        setUmkms(updated);
        toast.success("Data UMKM berhasil disimpan!", {
          description: `Profil "${formData.name || "UMKM"}" dan peringkat skor kelayakan otomatis telah diperbarui.`,
        });
      } else {
        const errMsg = res.error || "Gagal menyimpan data UMKM";
        setUmkmFormError(errMsg);
        toast.error("Gagal menyimpan data UMKM", {
          description: errMsg,
        });
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan";
      setUmkmFormError(errMsg);
      toast.error("Terjadi kesalahan sistem", {
        description: errMsg,
      });
    } finally {
      setIsSavingUmkm(false);
    }
  };

  const handleDeleteUmkm = async (id: string, name: string) => {
    if (!window.confirm(`Apakah Anda yakin ingin menonaktifkan / menghapus UMKM "${name}"?`)) {
      return;
    }
    try {
      const res = await deleteUmkmServerFn({ data: { id } });
      if (res.success) {
        const updated = await fetchUmkmList();
        setUmkms(updated);
        toast.success(`UMKM "${name}" berhasil dinonaktifkan`, {
          description: "Data UMKM telah dihapus dari daftar aktif.",
        });
      } else {
        toast.error("Gagal menonaktifkan UMKM", {
          description: res.error || "Terjadi kesalahan server",
        });
      }
    } catch (e) {
      toast.error("Terjadi kesalahan saat menonaktifkan UMKM");
    }
  };

  const handleUpdateWholesaleStatus = async (requestId: string, newStatus: string) => {
    setIsUpdatingStatus(requestId);
    try {
      const res = await updateWholesaleStatusServerFn({ data: { requestId, status: newStatus } });
      if (res.success) {
        setWholesales((prev) =>
          prev.map((item) =>
            item.id === requestId ? { ...item, status: newStatus as AdminWholesaleItem["status"] } : item,
          ),
        );
        toast.success("Status pesanan grosir diperbarui", {
          description: `Status diubah menjadi: ${newStatus}`,
        });
      } else {
        toast.error("Gagal memperbarui status grosir");
      }
    } catch (e) {
      console.error("Failed to update wholesale status:", e);
      toast.error("Terjadi kesalahan saat memperbarui status grosir");
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handleSaveMinatForm = async (formData: AdminMinatMutationInput, editId?: string) => {
    setIsSavingMinat(true);
    try {
      const res = editId
        ? await adminUpdateMinatServerFn({ data: { minatId: editId, minat: formData } })
        : await adminCreateMinatServerFn({ data: { minat: formData } });

      if (res.success) {
        setIsMinatFormOpen(false);
        setEditingMinat(null);
        await loadData();
        toast.success(editId ? "Data minat berhasil diperbarui" : "Data kontrak / minat berhasil dicatat");
      } else {
        toast.error("Gagal menyimpan data minat", {
          description: res.error || "Terjadi kesalahan pada server",
        });
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan data minat");
    } finally {
      setIsSavingMinat(false);
    }
  };

  const handleDeleteMinat = async (minatId: string, fullName: string, umkmName: string) => {
    if (!window.confirm(`Hapus catatan minat/kontrak dari "${fullName}" untuk "${umkmName}"?`)) {
      return;
    }
    setIsUpdatingStatus(minatId);
    try {
      const res = await adminDeleteMinatServerFn({ data: { minatId } });
      if (res.success) {
        if (selectedMinat?.id === minatId) setSelectedMinat(null);
        await loadData();
        toast.success("Data minat berhasil dihapus");
      } else {
        toast.error("Gagal menghapus data minat", {
          description: res.error || "Terjadi kesalahan pada server",
        });
      }
    } catch {
      toast.error("Terjadi kesalahan saat menghapus data minat");
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handleDeleteWholesale = async (requestId: string, fullName: string) => {
    if (!window.confirm(`Hapus permintaan grosir dari "${fullName}"?`)) {
      return;
    }
    setIsUpdatingStatus(requestId);
    try {
      const res = await adminDeleteWholesaleServerFn({ data: { requestId } });
      if (res.success) {
        setWholesales((prev) => prev.filter((item) => item.id !== requestId));
        toast.success("Permintaan grosir berhasil dihapus");
      } else {
        toast.error("Gagal menghapus permintaan grosir", {
          description: res.error || "Terjadi kesalahan pada server",
        });
      }
    } catch {
      toast.error("Terjadi kesalahan saat menghapus permintaan grosir");
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handleUpdatePotentialStatus = async (interestId: string, newStatus: string) => {
    setIsUpdatingStatus(interestId);
    try {
      const res = await updatePotentialInterestStatusServerFn({ data: { interestId, status: newStatus } });
      if (res.success) {
        setPotentialInterests((prev) =>
          prev.map((item) =>
            item.id === interestId ? { ...item, status: newStatus as AdminPotentialInterestItem["status"] } : item,
          ),
        );
        toast.success("Status minat peluang diperbarui");
      } else {
        toast.error("Gagal memperbarui status minat peluang");
      }
    } catch {
      toast.error("Terjadi kesalahan saat memperbarui status minat peluang");
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handleDeletePotentialInterest = async (interestId: string, fullName: string, title: string) => {
    if (!window.confirm(`Hapus catatan minat peluang dari "${fullName}" pada "${title}"?`)) {
      return;
    }
    setIsUpdatingStatus(interestId);
    try {
      const res = await adminDeletePotentialInterestServerFn({ data: { interestId } });
      if (res.success) {
        setPotentialInterests((prev) => prev.filter((item) => item.id !== interestId));
        toast.success("Data minat peluang berhasil dihapus");
      } else {
        toast.error("Gagal menghapus data minat peluang", {
          description: res.error || "Terjadi kesalahan pada server",
        });
      }
    } catch {
      toast.error("Terjadi kesalahan saat menghapus data minat peluang");
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handleSaveWholesaleForm = async (formData: AdminWholesaleMutationInput, editId?: string) => {
    setIsSavingWholesale(true);
    try {
      const res = editId
        ? await adminUpdateWholesaleServerFn({ data: { requestId: editId, request: formData } })
        : await adminCreateWholesaleServerFn({ data: { request: formData } });

      if (res.success) {
        setIsWholesaleFormOpen(false);
        setEditingWholesale(null);
        await loadData();
        toast.success(editId ? "Pesanan grosir berhasil diperbarui" : "Pesanan grosir baru berhasil dicatat");
      } else {
        toast.error("Gagal menyimpan pesanan grosir", {
          description: res.error || "Terjadi kesalahan pada server",
        });
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan pesanan grosir");
    } finally {
      setIsSavingWholesale(false);
    }
  };

  const handleSavePotentialForm = async (formData: AdminPotentialMutationInput) => {
    setIsSavingPotential(true);
    try {
      const res = await adminSavePotentialServerFn({ data: { potential: formData } });
      if (res.success) {
        setIsPotentialFormOpen(false);
        setEditingPotential(null);
        await loadData();
        toast.success(formData.id ? "Peluang usaha berhasil diperbarui" : "Peluang usaha baru berhasil ditambahkan");
      } else {
        toast.error("Gagal menyimpan peluang usaha", {
          description: res.error || "Terjadi kesalahan pada server",
        });
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan peluang usaha");
    } finally {
      setIsSavingPotential(false);
    }
  };

  const handleDeletePotential = async (potentialId: string, title: string) => {
    if (!window.confirm(`Hapus peluang usaha "${title}" dari daftar website?`)) {
      return;
    }
    setIsUpdatingStatus(potentialId);
    try {
      const res = await adminDeletePotentialServerFn({ data: { id: potentialId } });
      if (res.success) {
        setPotentials((prev) => prev.filter((item) => item.id !== potentialId));
        toast.success("Peluang usaha berhasil dihapus");
      } else {
        toast.error("Gagal menghapus peluang usaha", {
          description: res.error || "Terjadi kesalahan pada server",
        });
      }
    } catch {
      toast.error("Terjadi kesalahan saat menghapus peluang usaha");
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  const handleSavePotentialInterestForm = async (
    formData: AdminPotentialInterestMutationInput,
    editId?: string,
  ) => {
    setIsSavingPotentialInterest(true);
    try {
      const res = editId
        ? await adminUpdatePotentialInterestServerFn({ data: { interestId: editId, interest: formData } })
        : await adminCreatePotentialInterestServerFn({ data: { interest: formData } });

      if (res.success) {
        setIsPotentialInterestFormOpen(false);
        setEditingPotentialInterest(null);
        await loadData();
        toast.success(editId ? "Catatan minat peluang diperbarui" : "Pendaftar minat peluang berhasil dicatat");
      } else {
        toast.error("Gagal menyimpan catatan minat peluang", {
          description: res.error || "Terjadi kesalahan pada server",
        });
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan catatan minat peluang");
    } finally {
      setIsSavingPotentialInterest(false);
    }
  };

  const formatDate = (val: string) =>
    new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(val));

  const formatRupiah = (val?: number | null) => {
    if (!val) return "Rp0";
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(val);
  };

  // Filtered lists
  const filteredMinats = minats.filter((item) => {
    const q = searchMinat.toLowerCase();
    const matchesSearch =
      item.mitraFullName.toLowerCase().includes(q) ||
      (item.mitraUsername && item.mitraUsername.toLowerCase().includes(q)) ||
      (item.email && item.email.toLowerCase().includes(q)) ||
      item.umkmName.toLowerCase().includes(q) ||
      (item.organizationName && item.organizationName.toLowerCase().includes(q));
    const matchesStatus = filterMinatStatus === "all" || item.status === filterMinatStatus;
    return matchesSearch && matchesStatus;
  });

  const filteredWholesales = wholesales.filter((item) => {
    const q = searchWholesale.toLowerCase();
    const matchesSearch =
      item.fullName.toLowerCase().includes(q) ||
      (item.organizationName && item.organizationName.toLowerCase().includes(q)) ||
      item.phone.includes(searchWholesale) ||
      item.items.some((product) => product.productName.toLowerCase().includes(q));
    const matchesStatus = filterWholesaleStatus === "all" || item.status === filterWholesaleStatus;
    return matchesSearch && matchesStatus;
  });

  const filteredPotentials = potentialInterests.filter((item) => {
    const q = searchPotential.toLowerCase();
    const matchesSearch =
      item.fullName.toLowerCase().includes(q) ||
      item.potentialTitle.toLowerCase().includes(q) ||
      (item.email && item.email.toLowerCase().includes(q)) ||
      item.phone.includes(searchPotential);
    const matchesStatus = filterPotentialStatus === "all" || item.status === filterPotentialStatus;
    return matchesSearch && matchesStatus;
  });

  const filteredUmkms = umkms.filter((u) => {
    const q = searchUmkm.toLowerCase();
    const matchesSearch =
      u.name.toLowerCase().includes(q) ||
      u.owner.toLowerCase().includes(q) ||
      u.category.toLowerCase().includes(q);
    const matchesCategory = filterUmkmCategory === "all" || u.category === filterUmkmCategory;
    return matchesSearch && matchesCategory;
  });

  // Derived overview metrics
  const wholesaleBaruCount = wholesales.filter((w) => w.status === "baru").length;
  const wholesaleDihubungiCount = wholesales.filter((w) => w.status === "dihubungi").length;
  const wholesaleSelesaiCount = wholesales.filter((w) => w.status === "selesai").length;

  const realizedInvestmentTotal = minats
    .filter((m) => m.status === "disetujui" || m.status === "selesai")
    .reduce((sum, m) => sum + (m.nominalInvestment ?? 0), 0);
  const totalEstimatedInvestment = minats.reduce((sum, m) => sum + (m.nominalInvestment ?? 0), 0);

  const editingUmkmStats: AdminUmkmStats | undefined = React.useMemo(() => {
    const targetId = editingUmkm?.id;
    if (!targetId) return undefined;

    const matchingWholesales = wholesales.filter((w) => w.items.some((item) => item.umkmId === targetId));
    const matchingMinats = minats.filter((m) => m.umkmId === targetId);
    const approvedOrDone = matchingMinats.filter((m) => m.status === "disetujui" || m.status === "selesai");

    return {
      wholesaleTotal: matchingWholesales.length,
      wholesaleDone: matchingWholesales.filter((w) => w.status === "selesai").length,
      minatTotal: matchingMinats.length,
      minatApprovedOrDone: approvedOrDone.length,
      investedNominal: approvedOrDone.reduce((sum, m) => sum + (m.nominalInvestment ?? 0), 0),
      totalEstimatedNominal: matchingMinats.reduce((sum, m) => sum + (m.nominalInvestment ?? 0), 0),
    };
  }, [editingUmkm?.id, wholesales, minats]);

  if (authLoading || (!isAdmin && isLoggedIn)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm font-semibold text-muted-foreground">Memverifikasi hak akses admin...</p>
      </div>
    );
  }

  // Tampilan 1 Halaman Penuh untuk Tambah & Edit UMKM
  if (isEditingUmkm) {
    return (
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <SiteHeader />
        <main className="flex-1 px-4 py-8 sm:px-6 md:px-8">
          <div className="mx-auto max-w-6xl">
            <AdminUmkmEditor
              umkm={editingUmkm}
              umkmStats={editingUmkmStats}
              onBack={() => {
                setIsEditingUmkm(false);
                setEditingUmkm(null);
                setUmkmFormError(null);
              }}
              onSave={handleSaveUmkm}
              isSaving={isSavingUmkm}
              error={umkmFormError}
            />
          </div>
        </main>
        <SiteFooter compact />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="flex-1 px-4 py-8 sm:px-6 md:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-xl bg-primary text-primary-foreground shadow-clay">
                  <ShieldCheck className="size-5" />
                </span>
                <h1 className="font-display text-2xl font-bold sm:text-3xl">Dashboard Admin Klepu</h1>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Pengawasan komprehensif mitra, penawaran minat investasi, dan aktivitas UMKM desa.
              </p>
            </div>

            <Button variant="outline" size="sm" onClick={loadData} disabled={isLoading} className="gap-2 self-start">
              <RefreshCw className={`size-4 ${isLoading ? "animate-spin" : ""}`} /> Muat Ulang
            </Button>
          </div>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            {/* Sidebar Navigation */}
            <aside className="w-full shrink-0 lg:sticky lg:top-24 lg:w-64">
              <nav
                aria-label="Menu Dashboard Admin"
                className="flex flex-wrap gap-1.5 rounded-3xl border border-border/80 bg-card p-2.5 shadow-clay lg:flex-col lg:gap-1 lg:p-3"
              >
                <p className="hidden px-3 pt-1 pb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground lg:block">
                  Operasional
                </p>
                {(
                  [
                    { id: "overview", label: "Ringkasan", icon: TrendingUp },
                    {
                      id: "minat",
                      label: "Minat Masuk",
                      icon: Briefcase,
                      badge: String(minats.length + potentialInterests.length),
                    },
                    { id: "grosir", label: "Permintaan Grosir", icon: Package, badge: String(wholesales.length) },
                    {
                      id: "peluang",
                      label: "Kelola Peluang",
                      icon: Sprout,
                      badge: String(potentials.length),
                    },
                    { id: "umkm", label: "Kelola UMKM", icon: Store, badge: String(umkms.length) },
                  ] as const
                ).map((nav) => {
                  const Icon = nav.icon;
                  const isActive = activeTab === nav.id;
                  return (
                    <button
                      key={nav.id}
                      type="button"
                      onClick={() => setActiveTab(nav.id)}
                      className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold transition-all lg:w-full lg:text-sm ${
                        isActive
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-foreground/75 hover:bg-muted/60 hover:text-foreground"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="size-4 shrink-0" />
                        <span>{nav.label}</span>
                      </span>
                      {"badge" in nav && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            isActive
                              ? "bg-primary-foreground/20 text-primary-foreground"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {nav.badge}
                        </span>
                      )}
                    </button>
                  );
                })}

                <div className="my-1.5 hidden border-t border-border/70 lg:block" />
                <p className="hidden px-3 pt-1 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground lg:block">
                  Website
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("settings")}
                  className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold transition-all lg:w-full lg:text-sm ${
                    activeTab === "settings"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-foreground/75 hover:bg-muted/60 hover:text-foreground"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Settings className="size-4 shrink-0" />
                    <span>Pengaturan Web</span>
                  </span>
                </button>
              </nav>
            </aside>

            {/* Main Panel */}
            <div className="min-w-0 flex-1 space-y-6">

          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* Total UMKM */}
                <div className="rounded-3xl border border-border/80 bg-card p-6 shadow-clay">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-xs font-bold uppercase tracking-wider">Total UMKM</span>
                    <Building2 className="size-5 text-primary" />
                  </div>
                  <div className="mt-3 font-display text-3xl font-extrabold text-foreground">
                    {stats?.totalUmkm ?? umkms.length}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Entitas usaha aktif terdaftar</p>
                </div>

                {/* Permintaan Grosir */}
                <div className="rounded-3xl border border-border/80 bg-card p-6 shadow-clay">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-xs font-bold uppercase tracking-wider">Permintaan Grosir</span>
                    <Package className="size-5 text-primary" />
                  </div>
                  <div className="mt-3 font-display text-3xl font-extrabold text-foreground">
                    {wholesales.length}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {wholesaleBaruCount} Baru · {wholesaleDihubungiCount} Dihubungi · {wholesaleSelesaiCount} Selesai
                  </p>
                </div>

                {/* Total Minat */}
                <div className="rounded-3xl border border-border/80 bg-card p-6 shadow-clay">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-xs font-bold uppercase tracking-wider">Proposal Minat</span>
                    <Briefcase className="size-5 text-primary" />
                  </div>
                  <div className="mt-3 font-display text-3xl font-extrabold text-foreground">
                    {minats.length}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {stats?.minatMenunggu ?? 0} Baru · {stats?.minatDiskusi ?? 0} Diskusi · {minats.filter((m) => m.status === "disetujui" || m.status === "selesai").length} Disetujui/Selesai
                  </p>
                </div>

                {/* Total Dana Investasi Terealisasi */}
                <div className="rounded-3xl border border-border/80 bg-card p-6 shadow-clay">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-xs font-bold uppercase tracking-wider">Dana Terealisasi</span>
                    <TrendingUp className="size-5 text-primary" />
                  </div>
                  <div className="mt-3 font-display text-2xl font-extrabold text-primary">
                    {formatRupiah(realizedInvestmentTotal)}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Estimasi total pengajuan: {formatRupiah(totalEstimatedInvestment)}
                  </p>
                </div>
              </div>

              {/* Quick Preview Minat Terkini */}
              <div className="rounded-3xl border border-border/80 bg-card p-6 shadow-clay">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold">Aktivitas Minat Investasi Terbaru</h2>
                  <Button variant="ghost" size="sm" onClick={() => setActiveTab("minat")}>
                    Lihat Semua
                  </Button>
                </div>

                {minats.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Belum ada proposal minat investasi yang diajukan oleh mitra.
                  </p>
                ) : (
                  <div className="divide-y divide-border/60">
                    {minats.slice(0, 5).map((m) => (
                      <div key={m.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-foreground">{m.mitraFullName}</span>
                            <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                              {m.mitraType}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Tertarik pada <strong className="text-foreground">{m.umkmName}</strong> · Tipe: {m.investmentType}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-bold text-primary">{formatRupiah(m.nominalInvestment)}</span>
                          <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
                            {m.status.replace("_", " ")}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MINAT MASUK (INVESTASI UMKM & PELUANG BARU) */}
          {activeTab === "minat" && (
            <div className="space-y-6">
              <div className="inline-flex flex-wrap gap-1 rounded-full border border-border/70 bg-secondary/80 p-1.5 shadow-sm">
                <button
                  type="button"
                  onClick={() => setMinatSubTab("investasi")}
                  className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all sm:text-sm ${
                    minatSubTab === "investasi"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-foreground/75 hover:bg-background/60 hover:text-foreground"
                  }`}
                >
                  <Briefcase className="size-4" /> Minat Investasi UMKM ({minats.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMinatSubTab("peluang")}
                  className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all sm:text-sm ${
                    minatSubTab === "peluang"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-foreground/75 hover:bg-background/60 hover:text-foreground"
                  }`}
                >
                  <Sprout className="size-4" /> Minat Peluang Baru ({potentialInterests.length})
                </button>
              </div>

              {minatSubTab === "investasi" && (
                <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Cari mitra / UMKM..."
                    value={searchMinat}
                    onChange={(e) => setSearchMinat(e.target.value)}
                    className="pl-9"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Filter className="size-4 text-muted-foreground" />
                  <select
                    value={filterMinatStatus}
                    onChange={(e) => setFilterMinatStatus(e.target.value)}
                    className="rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
                  >
                    <option value="all">Semua Status</option>
                    <option value="menunggu_konfirmasi">Menunggu Konfirmasi</option>
                    <option value="dalam_diskusi">Dalam Diskusi</option>
                    <option value="disetujui">Disetujui</option>
                    <option value="ditolak">Ditolak</option>
                    <option value="selesai">Selesai</option>
                  </select>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={filteredMinats.length === 0}
                    onClick={() =>
                      downloadCsv(
                        `minat-investasi-klepu-${new Date().toISOString().slice(0, 10)}.csv`,
                        [
                          "Tanggal",
                          "Nama Mitra",
                          "Jenis Mitra",
                          "Organisasi",
                          "HP / WhatsApp",
                          "Email",
                          "Pilihan Kontak",
                          "UMKM Tujuan",
                          "Bentuk Kerjasama",
                          "Objek",
                          "Nominal (Rp)",
                          "Status",
                          "Catatan",
                        ],
                        filteredMinats.map((m) => [
                          formatDate(m.createdAt),
                          m.mitraFullName,
                          m.mitraType,
                          m.organizationName || "",
                          m.contactPhone,
                          m.email || "",
                          (m.preferredContacts || ["whatsapp"]).join(", "),
                          m.umkmName,
                          m.investmentType.replace(/_/g, " "),
                          m.targetItem || "",
                          m.nominalInvestment ?? "",
                          m.status.replace(/_/g, " "),
                          m.notes,
                        ]),
                      )
                    }
                    className="h-9 gap-1.5 text-xs font-semibold"
                  >
                    <Download className="size-3.5" /> Unduh CSV
                  </Button>
                  <Button
                    variant="clay"
                    size="sm"
                    onClick={() => {
                      setEditingMinat(null);
                      setIsMinatFormOpen(true);
                    }}
                    className="h-9 gap-1.5 text-xs font-bold"
                  >
                    <Plus className="size-3.5" /> Catat Minat / Kontrak Manual
                  </Button>
                </div>
              </div>

              {filteredMinats.length === 0 ? (
                <div className="rounded-3xl border border-border/80 bg-card p-12 text-center text-sm text-muted-foreground shadow-clay">
                  Tidak ada data minat investasi yang sesuai kriteria.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-3xl border border-border/80 bg-card shadow-clay">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/80 bg-muted/40 font-bold uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Mitra & Kontak</th>
                        <th className="px-4 py-3">UMKM Tujuan</th>
                        <th className="px-4 py-3">Bentuk & Objek Investasi</th>
                        <th className="px-4 py-3">Nominal & Dokumen</th>
                        <th className="px-4 py-3">Catatan Proposal</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {filteredMinats.map((m) => (
                        <tr key={m.id} className="align-top hover:bg-muted/20">
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-foreground">{m.mitraFullName}</div>
                            {m.mitraUsername ? (
                              <div className="text-[11px] text-muted-foreground">@{m.mitraUsername}</div>
                            ) : (
                              <span className="mt-0.5 inline-block rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                                Tamu · {m.mitraType}
                              </span>
                            )}
                            {m.organizationName && (
                              <div className="mt-0.5 text-[11px] font-medium text-primary">{m.organizationName}</div>
                            )}
                            {m.contactPhone && (
                              <div className="mt-1 inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-foreground/90">
                                <Phone className="size-3 text-muted-foreground" /> {m.contactPhone}
                              </div>
                            )}
                            {m.email && (
                              <div className="mt-0.5 text-[11px] text-muted-foreground">{m.email}</div>
                            )}
                            <div className="mt-2">
                              <AdminContactActions
                                compact
                                hidePhoneNumber
                                phone={m.contactPhone}
                                email={m.email}
                                preferredContacts={m.preferredContacts}
                                whatsappMessage={`Halo ${m.mitraFullName}, terima kasih telah mengajukan minat kerjasama untuk ${m.umkmName} melalui Lapak UMKM Desa Klepu.`}
                              />
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-foreground">{m.umkmName}</div>
                            <div className="text-[11px] text-muted-foreground">{m.umkmCategory}</div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="capitalize font-semibold text-foreground">{m.investmentType.replace("_", " ")}</div>
                            {m.targetItem && (
                              <div className="mt-0.5 text-[11px] text-muted-foreground">
                                Objek: <span className="font-medium text-foreground">{m.targetItem}</span>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-bold text-primary">{formatRupiah(m.nominalInvestment)}</div>
                            {m.proposalUrl ? (
                              <a
                                href={m.proposalUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-1 inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary hover:bg-primary/20"
                              >
                                <FileText className="size-3" />
                                <span className="max-w-[120px] truncate">{m.proposalFilename || "Proposal"}</span>
                                <Download className="size-2.5" />
                              </a>
                            ) : m.proposalFilename ? (
                              <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                                <FileText className="size-3" /> {m.proposalFilename}
                              </span>
                            ) : null}
                          </td>
                          <td className="max-w-xs px-4 py-3.5">
                            <p className="line-clamp-2 text-foreground/80">{m.notes}</p>
                            {m.adminNotes && (
                              <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-primary">
                                <MessageSquare className="size-3" /> Respon admin tersedia
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <select
                              value={m.status}
                              disabled={isUpdatingStatus === m.id}
                              onChange={(e) => handleUpdateStatus(m.id, e.target.value)}
                              className="rounded-lg border border-input bg-background px-2 py-1 text-xs font-medium"
                            >
                              <option value="menunggu_konfirmasi">Menunggu</option>
                              <option value="dalam_diskusi">Diskusi</option>
                              <option value="disetujui">Disetujui</option>
                              <option value="ditolak">Ditolak</option>
                              <option value="selesai">Selesai</option>
                            </select>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setSelectedMinat(m)}
                                className="h-8 gap-1 text-xs"
                              >
                                <Eye className="size-3.5" /> Detail
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setEditingMinat(m);
                                  setIsMinatFormOpen(true);
                                }}
                                className="h-8 gap-1 text-xs"
                              >
                                <Edit3 className="size-3.5" /> Edit
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                disabled={isUpdatingStatus === m.id}
                                onClick={() => handleDeleteMinat(m.id, m.mitraFullName, m.umkmName)}
                                className="size-8 p-0"
                                title="Hapus data minat"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
                </div>
              )}

              {minatSubTab === "peluang" && (
                <div className="space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative flex-1 sm:max-w-xs">
                      <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        type="text"
                        placeholder="Cari pemohon / peluang..."
                        value={searchPotential}
                        onChange={(e) => setSearchPotential(e.target.value)}
                        className="pl-9"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Filter className="size-4 text-muted-foreground" />
                      <select
                        value={filterPotentialStatus}
                        onChange={(e) => setFilterPotentialStatus(e.target.value)}
                        className="rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
                      >
                        <option value="all">Semua Status</option>
                        <option value="baru">Baru</option>
                        <option value="dihubungi">Sudah Dihubungi</option>
                        <option value="selesai">Selesai</option>
                        <option value="dibatalkan">Dibatalkan</option>
                      </select>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={filteredPotentials.length === 0}
                        onClick={() =>
                          downloadCsv(
                            `minat-peluang-klepu-${new Date().toISOString().slice(0, 10)}.csv`,
                            ["Tanggal", "Nama Pemohon", "Peluang Desa", "HP / WhatsApp", "Email", "Pilihan Kontak", "Status", "Catatan"],
                            filteredPotentials.map((p) => [
                              formatDate(p.createdAt),
                              p.fullName,
                              p.potentialTitle,
                              p.phone,
                              p.email || "",
                              (p.preferredContacts || ["whatsapp"]).join(", "),
                              p.status,
                              p.notes || "",
                            ]),
                          )
                        }
                        className="h-9 gap-1.5 text-xs font-semibold"
                      >
                        <Download className="size-3.5" /> Unduh CSV
                      </Button>
                      <Button
                        variant="clay"
                        size="sm"
                        onClick={() => {
                          setEditingPotentialInterest(null);
                          setIsPotentialInterestFormOpen(true);
                        }}
                        className="h-9 gap-1.5 text-xs font-semibold"
                      >
                        <Plus className="size-3.5" /> Catat Minat Manual
                      </Button>
                    </div>
                  </div>

                  {filteredPotentials.length === 0 ? (
                    <div className="rounded-3xl border border-border/80 bg-card p-12 text-center text-sm text-muted-foreground shadow-clay">
                      {potentialInterests.length === 0
                        ? "Belum ada pendaftar minat peluang UMKM baru."
                        : "Tidak ada data minat peluang yang sesuai kriteria."}
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-3xl border border-border/80 bg-card shadow-clay">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-border/80 bg-muted/40 font-bold uppercase tracking-wider text-muted-foreground">
                          <tr>
                            <th className="px-4 py-3">Pemohon</th>
                            <th className="px-4 py-3">Kontak</th>
                            <th className="px-4 py-3">Peluang Desa</th>
                            <th className="px-4 py-3">Catatan</th>
                            <th className="px-4 py-3">Tanggal</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {filteredPotentials.map((p) => (
                            <tr key={p.id} className="align-top hover:bg-muted/20">
                              <td className="px-4 py-3.5 font-semibold text-foreground">{p.fullName}</td>
                              <td className="px-4 py-3.5">
                                <div className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-foreground">
                                  <Phone className="size-3 text-muted-foreground" /> {p.phone}
                                </div>
                                {p.email && (
                                  <a
                                    href={`mailto:${p.email}`}
                                    className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary"
                                  >
                                    <Mail className="size-3 shrink-0" /> {p.email}
                                  </a>
                                )}
                                <div className="mt-2">
                                  <AdminContactActions
                                    compact
                                    hidePhoneNumber
                                    phone={p.phone}
                                    email={p.email}
                                    preferredContacts={p.preferredContacts}
                                    whatsappMessage={`Halo ${p.fullName}, terima kasih telah menyatakan minat pada peluang ${p.potentialTitle} di Desa Klepu.`}
                                  />
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                <span className="inline-block rounded bg-secondary px-2 py-0.5 text-[11px] font-bold text-secondary-foreground">
                                  {p.potentialTitle}
                                </span>
                              </td>
                              <td className="max-w-xs px-4 py-3.5">
                                {p.notes ? (
                                  <p className="line-clamp-3 text-foreground/80" title={p.notes}>
                                    {p.notes}
                                  </p>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">
                                {formatDate(p.createdAt)}
                              </td>
                              <td className="px-4 py-3.5">
                                <select
                                  value={p.status}
                                  disabled={isUpdatingStatus === p.id}
                                  onChange={(e) => handleUpdatePotentialStatus(p.id, e.target.value)}
                                  className="rounded-lg border border-input bg-background px-2 py-1 text-xs font-medium"
                                >
                                  <option value="baru">Baru</option>
                                  <option value="dihubungi">Dihubungi</option>
                                  <option value="selesai">Selesai</option>
                                  <option value="dibatalkan">Dibatalkan</option>
                                </select>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={isUpdatingStatus === p.id}
                                    onClick={() => {
                                      setEditingPotentialInterest(p);
                                      setIsPotentialInterestFormOpen(true);
                                    }}
                                    className="h-8 gap-1 text-xs"
                                    title="Edit catatan minat peluang"
                                  >
                                    <Edit3 className="size-3.5" /> Edit
                                  </Button>
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    disabled={isUpdatingStatus === p.id}
                                    onClick={() => handleDeletePotentialInterest(p.id, p.fullName, p.potentialTitle)}
                                    className="size-8 p-0"
                                    title="Hapus minat peluang"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB: PERMINTAAN GROSIR */}
          {activeTab === "grosir" && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Cari pemohon / produk..."
                    value={searchWholesale}
                    onChange={(e) => setSearchWholesale(e.target.value)}
                    className="pl-9"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Filter className="size-4 text-muted-foreground" />
                  <select
                    value={filterWholesaleStatus}
                    onChange={(e) => setFilterWholesaleStatus(e.target.value)}
                    className="rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
                  >
                    <option value="all">Semua Status</option>
                    <option value="baru">Baru</option>
                    <option value="dihubungi">Sudah Dihubungi</option>
                    <option value="selesai">Selesai</option>
                    <option value="dibatalkan">Dibatalkan</option>
                  </select>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={filteredWholesales.length === 0}
                    onClick={() =>
                      downloadCsv(
                        `pesanan-grosir-klepu-${new Date().toISOString().slice(0, 10)}.csv`,
                        [
                          "Tanggal",
                          "Nama Pemohon",
                          "Jenis",
                          "Toko / Usaha",
                          "HP / WhatsApp",
                          "Email",
                          "Pilihan Kontak",
                          "Produk Dibutuhkan",
                          "Status",
                          "Catatan",
                        ],
                        filteredWholesales.map((w) => [
                          formatDate(w.createdAt),
                          w.fullName,
                          w.requesterType,
                          w.organizationName || "",
                          w.phone,
                          w.email || "",
                          (w.preferredContacts || ["whatsapp"]).join(", "),
                          w.items.map((p) => `${p.quantity} ${p.unit} ${p.productName}`).join("; "),
                          w.status,
                          w.notes || "",
                        ]),
                      )
                    }
                    className="h-9 gap-1.5 text-xs font-semibold"
                  >
                    <Download className="size-3.5" /> Unduh CSV
                  </Button>
                  <Button
                    variant="clay"
                    size="sm"
                    onClick={() => {
                      setEditingWholesale(null);
                      setIsWholesaleFormOpen(true);
                    }}
                    className="h-9 gap-1.5 text-xs font-semibold"
                  >
                    <Plus className="size-3.5" /> Catat Pesanan Grosir
                  </Button>
                </div>
              </div>

              {filteredWholesales.length === 0 ? (
                <div className="rounded-3xl border border-border/80 bg-card p-12 text-center text-sm text-muted-foreground shadow-clay">
                  {wholesales.length === 0
                    ? "Belum ada permintaan grosir yang masuk."
                    : "Tidak ada permintaan grosir yang sesuai kriteria."}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-3xl border border-border/80 bg-card shadow-clay">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/80 bg-muted/40 font-bold uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Pemohon</th>
                        <th className="px-4 py-3">Kontak</th>
                        <th className="px-4 py-3">Produk Dibutuhkan</th>
                        <th className="px-4 py-3">Catatan</th>
                        <th className="px-4 py-3">Tanggal</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {filteredWholesales.map((w) => (
                        <tr key={w.id} className="align-top hover:bg-muted/20">
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-foreground">{w.fullName}</div>
                            <span className="mt-1 inline-block rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                              {w.requesterType === "organisasi" ? "Organisasi" : "Perorangan"}
                            </span>
                            {w.organizationName && (
                              <div className="mt-0.5 text-[11px] font-medium text-primary">{w.organizationName}</div>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-foreground">
                              <Phone className="size-3 text-muted-foreground" /> {w.phone}
                            </div>
                            {w.email && (
                              <a
                                href={`mailto:${w.email}`}
                                className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary"
                              >
                                <Mail className="size-3 shrink-0" /> {w.email}
                              </a>
                            )}
                            <div className="mt-2">
                              <AdminContactActions
                                compact
                                hidePhoneNumber
                                phone={w.phone}
                                email={w.email}
                                preferredContacts={w.preferredContacts}
                                whatsappMessage={`Halo ${w.fullName}, terima kasih telah mengajukan permintaan grosir melalui Lapak UMKM Desa Klepu.`}
                              />
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <ul className="space-y-0.5">
                              {w.items.map((product) => (
                                <li key={product.id} className="text-foreground">
                                  <span className="font-bold text-primary">
                                    {Number(product.quantity).toLocaleString("id-ID")} {product.unit}
                                  </span>{" "}
                                  · {product.productName}
                                </li>
                              ))}
                            </ul>
                          </td>
                          <td className="max-w-xs px-4 py-3.5">
                            {w.notes ? (
                              <p className="line-clamp-3 text-foreground/80" title={w.notes}>
                                {w.notes}
                              </p>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">
                            {formatDate(w.createdAt)}
                          </td>
                          <td className="px-4 py-3.5">
                            <select
                              value={w.status}
                              disabled={isUpdatingStatus === w.id}
                              onChange={(e) => handleUpdateWholesaleStatus(w.id, e.target.value)}
                              className="rounded-lg border border-input bg-background px-2 py-1 text-xs font-medium"
                            >
                              <option value="baru">Baru</option>
                              <option value="dihubungi">Dihubungi</option>
                              <option value="selesai">Selesai</option>
                              <option value="dibatalkan">Dibatalkan</option>
                            </select>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isUpdatingStatus === w.id}
                                onClick={() => {
                                  setEditingWholesale(w);
                                  setIsWholesaleFormOpen(true);
                                }}
                                className="h-8 gap-1 text-xs"
                                title="Edit pesanan grosir"
                              >
                                <Edit3 className="size-3.5" /> Edit
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                disabled={isUpdatingStatus === w.id}
                                onClick={() => handleDeleteWholesale(w.id, w.fullName)}
                                className="size-8 p-0"
                                title="Hapus permintaan grosir"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: KELOLA PELUANG DESA */}
          {activeTab === "peluang" && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 rounded-3xl border border-border/80 bg-card p-5 shadow-clay sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-foreground">
                    <Lightbulb className="size-5 text-amber-600" /> Kelola Peluang Usaha di Website ({potentials.length})
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Kelola kartu peluang usaha baru yang muncul di bagian &ldquo;Peluang UMKM Baru&rdquo; halaman utama.
                  </p>
                </div>
                <Button
                  variant="clay"
                  size="sm"
                  onClick={() => {
                    setEditingPotential(null);
                    setIsPotentialFormOpen(true);
                  }}
                  className="gap-1.5 self-start text-xs font-semibold sm:self-auto"
                >
                  <Plus className="size-3.5" /> Tambah Peluang Baru
                </Button>
              </div>

              {potentials.length === 0 ? (
                <div className="rounded-3xl border border-border/80 bg-card p-10 text-center text-sm text-muted-foreground shadow-clay">
                  Belum ada daftar peluang usaha yang dibuat. Klik &ldquo;Tambah Peluang Baru&rdquo; untuk menampilkan ide usaha baru di website.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {potentials.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between overflow-hidden rounded-3xl border border-border/80 bg-card shadow-clay"
                    >
                      <div>
                        {item.imageUrl ? (
                          <div className="aspect-[16/9] w-full overflow-hidden bg-muted">
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          </div>
                        ) : (
                          <div className="flex aspect-[16/9] w-full items-center justify-center bg-amber-500/10 text-amber-700">
                            <Lightbulb className="size-10 opacity-70" />
                          </div>
                        )}
                        <div className="p-5">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                item.isActive
                                  ? "bg-emerald-500/15 text-emerald-700"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {item.isActive ? "Ditampilkan" : "Disembunyikan"}
                            </span>
                            <span className="text-[11px] font-medium text-muted-foreground">
                              Urutan #{item.sortOrder}
                            </span>
                          </div>
                          <h3 className="mt-2.5 font-display text-base font-extrabold text-foreground">
                            {item.title}
                          </h3>
                          <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                            {item.description}
                          </p>
                          {item.ideas && item.ideas.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {item.ideas.slice(0, 3).map((idea) => (
                                <span
                                  key={idea}
                                  className="rounded-lg bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground"
                                >
                                  {idea}
                                </span>
                              ))}
                              {item.ideas.length > 3 && (
                                <span className="text-[11px] text-muted-foreground">
                                  +{item.ideas.length - 3} ide lain
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 border-t border-border/60 px-5 py-3">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingPotential(item);
                            setIsPotentialFormOpen(true);
                          }}
                          className="h-8 gap-1 text-xs"
                        >
                          <Edit3 className="size-3.5" /> Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={isUpdatingStatus === item.id}
                          onClick={() => handleDeletePotential(item.id, item.title)}
                          className="size-8 p-0"
                          title="Hapus peluang usaha"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: KELOLA UMKM (CRUD) */}
          {activeTab === "umkm" && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Cari UMKM / pemilik / produk..."
                    value={searchUmkm}
                    onChange={(e) => setSearchUmkm(e.target.value)}
                    className="pl-9"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Filter className="size-4 text-muted-foreground" />
                  <select
                    value={filterUmkmCategory}
                    onChange={(e) => setFilterUmkmCategory(e.target.value)}
                    className="rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
                  >
                    <option value="all">Semua Kategori</option>
                    <option value="Makanan">Makanan</option>
                    <option value="Kopi">Kopi</option>
                    <option value="Herbal">Herbal</option>
                    <option value="Kerajinan">Kerajinan</option>
                    <option value="Kuliner">Kuliner</option>
                  </select>

                  <Button
                    onClick={() => {
                      setEditingUmkm(null);
                      setUmkmFormError(null);
                      setIsEditingUmkm(true);
                    }}
                    variant="clay"
                    size="sm"
                    className="gap-1.5"
                  >
                    <Plus className="size-4" /> Tambah UMKM
                  </Button>
                </div>
              </div>

              {filteredUmkms.length === 0 ? (
                <div className="rounded-3xl border border-border/80 bg-card p-12 text-center text-sm text-muted-foreground shadow-clay">
                  {umkms.length === 0 ? "Belum ada data UMKM." : "Tidak ada UMKM yang cocok dengan filter."}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-3xl border border-border/80 bg-card shadow-clay">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/80 bg-muted/40 font-bold uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">UMKM & Pemilik</th>
                        <th className="px-4 py-3">Kategori & Produk</th>
                        <th className="px-4 py-3">Modal & Kesiapan</th>
                        <th className="px-4 py-3 text-center">Skor & Prioritas</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {filteredUmkms.map((u) => {
                        const scoreVal = u.score ? scoreTotal(u.score) : null;
                        return (
                          <tr key={u.id} className="hover:bg-muted/20">
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                {u.image ? (
                                  <img
                                    src={u.image}
                                    alt={u.name}
                                    className="size-10 rounded-xl object-cover border border-border/60 shadow-sm"
                                  />
                                ) : (
                                  <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                                    <Store className="size-5" />
                                  </div>
                                )}
                                <div>
                                  <div className="font-bold text-foreground">{u.name}</div>
                                  <div className="text-[11px] text-muted-foreground">Oleh: {u.owner}</div>
                                  <div className="text-[10px] text-muted-foreground font-mono">/umkm/{u.slug}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                                {u.category}
                              </span>
                              <div className="mt-1 font-medium text-foreground">{u.product}</div>
                              {u.price && (
                                <div className="text-[11px] text-muted-foreground">Kisaran: {u.price}</div>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-primary">{u.investment || "-"}</div>
                              <div className="text-[11px] text-muted-foreground">{u.readiness || "Siap berkembang"}</div>
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              {scoreVal !== null ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-display text-xs font-black text-primary">
                                    {scoreVal} / 100
                                  </span>
                                  {u.priorityRank && (
                                    <span className="mt-0.5 text-[10px] font-semibold text-muted-foreground">
                                      Prioritas #{u.priorityRank}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <span
                                className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  u.activeStatus === "Nonaktif" || u.activeStatus === "Dihapus"
                                    ? "bg-destructive/10 text-destructive"
                                    : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                {u.activeStatus || "Aktif"}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button asChild variant="ghost" size="sm" className="size-8 p-0" title="Lihat Halaman">
                                  <Link to="/umkm/$slug" params={{ slug: u.slug }} target="_blank">
                                    <ExternalLink className="size-4" />
                                  </Link>
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 gap-1 text-xs"
                                  onClick={() => {
                                    setEditingUmkm(u);
                                    setUmkmFormError(null);
                                    setIsEditingUmkm(true);
                                  }}
                                >
                                  <Edit3 className="size-3.5" /> Edit
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  className="size-8 p-0"
                                  title="Hapus / Nonaktifkan"
                                  onClick={() => handleDeleteUmkm(u.id, u.name)}
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: PENGATURAN WEBSITE */}
          {activeTab === "settings" && (
            <form onSubmit={handleSaveSiteSettings} className="space-y-6">
              <div className="rounded-3xl border border-border/80 bg-card p-6 shadow-clay space-y-5">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-foreground">
                    <Settings className="size-5 text-primary" /> Identitas &amp; Informasi Website
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Perubahan di sini akan langsung tampil pada header, footer, dan informasi kontak resmi website Lapak UMKM Klepu.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ws-site-name" className="text-xs font-bold">
                      Nama Website *
                    </Label>
                    <Input
                      id="ws-site-name"
                      required
                      value={siteSettings.siteName}
                      onChange={(e) => setSiteSettings((prev) => ({ ...prev, siteName: e.target.value }))}
                      placeholder="Lapak UMKM Klepu"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ws-site-tagline" className="text-xs font-bold">
                      Subjudul / Lokasi Singkat
                    </Label>
                    <Input
                      id="ws-site-tagline"
                      value={siteSettings.siteTagline}
                      onChange={(e) => setSiteSettings((prev) => ({ ...prev, siteTagline: e.target.value }))}
                      placeholder="Desa Klepu · Sooko"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ws-village-url" className="text-xs font-bold">
                      Link Website Resmi Desa
                    </Label>
                    <Input
                      id="ws-village-url"
                      value={siteSettings.villageWebsiteUrl}
                      onChange={(e) => setSiteSettings((prev) => ({ ...prev, villageWebsiteUrl: e.target.value }))}
                      placeholder="https://klepu-sooko.desa.id/"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ws-village-addr" className="text-xs font-bold">
                      Alamat Balai Desa / Sekretariat
                    </Label>
                    <Input
                      id="ws-village-addr"
                      value={siteSettings.villageAddress}
                      onChange={(e) => setSiteSettings((prev) => ({ ...prev, villageAddress: e.target.value }))}
                      placeholder="Desa Klepu, Kecamatan Sooko, Ponorogo"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ws-footer-desc" className="text-xs font-bold">
                    Deskripsi Singkat di Bagian Bawah (Footer)
                  </Label>
                  <Textarea
                    id="ws-footer-desc"
                    rows={2}
                    value={siteSettings.footerDescription}
                    onChange={(e) => setSiteSettings((prev) => ({ ...prev, footerDescription: e.target.value }))}
                    placeholder="Etalase UMKM dan peluang kemitraan Desa Klepu..."
                  />
                </div>

                <div className="rounded-2xl border border-border bg-muted/20 p-4 space-y-3">
                  <div>
                    <p className="text-xs font-bold text-foreground">Ikon Tab Browser (Favicon)</p>
                    <p className="text-[11px] text-muted-foreground">
                      Ikon kecil yang muncul di sebelah judul tab browser. Disarankan gambar persegi (PNG/JPG/WEBP).
                    </p>
                  </div>
                  <input
                    ref={faviconInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleUploadFavicon}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-background shadow-sm">
                      <img
                        src={siteSettings.faviconUrl || "/favicon.png"}
                        alt="Pratinjau ikon website"
                        className="size-8 object-contain"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isUploadingFavicon}
                        onClick={() => faviconInputRef.current?.click()}
                        className="h-8 gap-1.5 text-xs font-semibold"
                      >
                        {isUploadingFavicon ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="size-3.5" />
                        )}
                        {isUploadingFavicon ? "Mengunggah..." : "Unggah / Ganti Ikon"}
                      </Button>
                      {siteSettings.faviconUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isUploadingFavicon}
                          onClick={() => setSiteSettings((prev) => ({ ...prev, faviconUrl: "" }))}
                          className="h-8 text-xs text-muted-foreground hover:text-destructive"
                        >
                          Kembalikan Ikon Bawaan
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-border/80 bg-card p-6 shadow-clay space-y-5">
                <div>
                  <h2 className="font-display text-base font-extrabold text-foreground">
                    Kontak &amp; Media Sosial Resmi Desa
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Opsional — tampil di footer website agar calon pembeli atau mitra mudah menghubungi pengelola desa.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ws-admin-wa" className="text-xs font-bold">
                      Nomor WhatsApp Pengelola Desa (Opsional)
                    </Label>
                    <Input
                      id="ws-admin-wa"
                      value={siteSettings.adminWhatsapp}
                      onChange={(e) => setSiteSettings((prev) => ({ ...prev, adminWhatsapp: e.target.value }))}
                      placeholder="0812-3456-7890"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ws-admin-email" className="text-xs font-bold">
                      Email Resmi Pengelola (Opsional)
                    </Label>
                    <Input
                      id="ws-admin-email"
                      type="email"
                      value={siteSettings.adminEmail}
                      onChange={(e) => setSiteSettings((prev) => ({ ...prev, adminEmail: e.target.value }))}
                      placeholder="umkm@klepu-sooko.desa.id"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-border/60 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-foreground">Media Sosial &amp; Kanal Resmi (Opsional)</p>
                      <p className="text-[11px] text-muted-foreground">
                        Bisa diisi username (misal: @umkmklepu) atau link halaman.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setSiteSettings((prev) => ({
                          ...prev,
                          socialLinks: [...prev.socialLinks, { platform: "Instagram", value: "" }],
                        }))
                      }
                      className="h-8 gap-1 text-xs"
                    >
                      <Plus className="size-3.5" /> Tambah Media Sosial
                    </Button>
                  </div>

                  {siteSettings.socialLinks.map((soc, idx) => (
                    <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[11rem_1fr_auto] sm:items-center">
                      <select
                        value={soc.platform}
                        onChange={(e) =>
                          setSiteSettings((prev) => ({
                            ...prev,
                            socialLinks: prev.socialLinks.map((row, i) =>
                              i === idx ? { ...row, platform: e.target.value } : row,
                            ),
                          }))
                        }
                        className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-medium"
                      >
                        <option value="Instagram">Instagram</option>
                        <option value="TikTok">TikTok</option>
                        <option value="Facebook">Facebook</option>
                        <option value="YouTube">YouTube</option>
                        <option value="Shopee">Shopee</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                      <Input
                        value={soc.value}
                        onChange={(e) =>
                          setSiteSettings((prev) => ({
                            ...prev,
                            socialLinks: prev.socialLinks.map((row, i) =>
                              i === idx ? { ...row, value: e.target.value } : row,
                            ),
                          }))
                        }
                        placeholder="Contoh: @lapakklepu atau https://instagram.com/..."
                        className="h-9 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setSiteSettings((prev) => ({
                            ...prev,
                            socialLinks: prev.socialLinks.filter((_, i) => i !== idx),
                          }))
                        }
                        className="size-8 text-muted-foreground hover:text-destructive"
                        aria-label="Hapus media sosial"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="clay" disabled={isSavingSettings} className="gap-2 font-bold">
                  <Save className="size-4" />
                  {isSavingSettings ? "Menyimpan..." : "Simpan Pengaturan Website"}
                </Button>
              </div>
            </form>
          )}
            </div>
          </div>
        </div>
      </main>



      <AdminMinatDetailDialog
        isOpen={!!selectedMinat}
        onClose={() => setSelectedMinat(null)}
        minat={selectedMinat}
        onUpdateStatus={handleSaveMinatNotes}
        isUpdating={!!isUpdatingStatus}
      />

      <AdminMinatFormDialog
        isOpen={isMinatFormOpen}
        onClose={() => {
          setIsMinatFormOpen(false);
          setEditingMinat(null);
        }}
        minat={editingMinat}
        umkmList={umkms}
        onSubmit={handleSaveMinatForm}
        isSaving={isSavingMinat}
      />

      <AdminWholesaleFormDialog
        isOpen={isWholesaleFormOpen}
        onClose={() => {
          setIsWholesaleFormOpen(false);
          setEditingWholesale(null);
        }}
        wholesale={editingWholesale}
        umkmList={umkms}
        onSubmit={handleSaveWholesaleForm}
        isSaving={isSavingWholesale}
      />

      <AdminPotentialFormDialog
        isOpen={isPotentialFormOpen}
        onClose={() => {
          setIsPotentialFormOpen(false);
          setEditingPotential(null);
        }}
        potential={editingPotential}
        onSubmit={handleSavePotentialForm}
        isSaving={isSavingPotential}
      />

      <AdminPotentialInterestFormDialog
        isOpen={isPotentialInterestFormOpen}
        onClose={() => {
          setIsPotentialInterestFormOpen(false);
          setEditingPotentialInterest(null);
        }}
        interest={editingPotentialInterest}
        potentials={potentials}
        onSubmit={handleSavePotentialInterestForm}
        isSaving={isSavingPotentialInterest}
      />

      <SiteFooter />
    </div>
  );
}
