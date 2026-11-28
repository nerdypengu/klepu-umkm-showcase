import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { AdminUmkmEditor, type AdminUmkmStats } from "@/components/admin-umkm-dialog";
import { AdminMinatDetailDialog } from "@/components/admin-minat-detail-dialog";
import { AdminMinatFormDialog } from "@/components/admin-minat-form-dialog";
import { AdminContactActions } from "@/components/admin-contact-actions";
import { downloadCsv } from "@/lib/csv-export";
import { fetchUmkmList } from "@/lib/umkm.functions";
import { scoreTotal, type Umkm } from "@/lib/umkm-data";
import {
  getAdminDashboardStatsServerFn,
  getAdminMinatListServerFn,
  getAdminWholesaleListServerFn,
  getAdminPotentialInterestsServerFn,
  adminCreateMinatServerFn,
  adminUpdateMinatServerFn,
  adminDeleteMinatServerFn,
  adminDeleteWholesaleServerFn,
  updatePotentialInterestStatusServerFn,
  adminDeletePotentialInterestServerFn,
  updateMinatStatusServerFn,
  updateWholesaleStatusServerFn,
  saveUmkmServerFn,
  deleteUmkmServerFn,
  type AdminDashboardStats,
  type AdminMinatItem,
  type AdminMinatMutationInput,
  type AdminPotentialInterestItem,
  type AdminWholesaleItem,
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

  const [activeTab, setActiveTab] = React.useState<"overview" | "minat" | "grosir" | "peluang" | "umkm">("overview");
  const [stats, setStats] = React.useState<AdminDashboardStats | null>(null);
  const [minats, setMinats] = React.useState<AdminMinatItem[]>([]);
  const [wholesales, setWholesales] = React.useState<AdminWholesaleItem[]>([]);
  const [potentialInterests, setPotentialInterests] = React.useState<AdminPotentialInterestItem[]>([]);
  const [umkms, setUmkms] = React.useState<Umkm[]>([]);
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

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const [statsRes, minatsRes, wholesalesRes, potentialsRes, umkmList] = await Promise.all([
        getAdminDashboardStatsServerFn(),
        getAdminMinatListServerFn(),
        getAdminWholesaleListServerFn(),
        getAdminPotentialInterestsServerFn(),
        fetchUmkmList().catch(() => []),
      ]);

      if (statsRes.success && statsRes.stats) setStats(statsRes.stats);
      if (minatsRes.success && minatsRes.minats) setMinats(minatsRes.minats);
      if (wholesalesRes.success && wholesalesRes.requests) setWholesales(wholesalesRes.requests);
      if (potentialsRes.success && potentialsRes.interests) setPotentialInterests(potentialsRes.interests);
      if (umkmList) setUmkms(umkmList);
    } catch (e) {
      console.error("Error loading admin data:", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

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
        <div className="mx-auto max-w-6xl space-y-8">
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

          {/* Navigation Tabs */}
          <div className="flex border-b border-border overflow-x-auto">
            <button
              onClick={() => setActiveTab("overview")}
              className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold whitespace-nowrap transition-all ${
                activeTab === "overview"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <TrendingUp className="size-4" /> Ringkasan & Statistik
            </button>
            <button
              onClick={() => setActiveTab("minat")}
              className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold whitespace-nowrap transition-all ${
                activeTab === "minat"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Briefcase className="size-4" /> Minat Investasi ({minats.length})
            </button>
            <button
              onClick={() => setActiveTab("grosir")}
              className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold whitespace-nowrap transition-all ${
                activeTab === "grosir"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Package className="size-4" /> Permintaan Grosir ({wholesales.length})
            </button>
            <button
              onClick={() => setActiveTab("peluang")}
              className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold whitespace-nowrap transition-all ${
                activeTab === "peluang"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Sprout className="size-4" /> Minat Peluang ({potentialInterests.length})
            </button>
            <button
              onClick={() => setActiveTab("umkm")}
              className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold whitespace-nowrap transition-all ${
                activeTab === "umkm"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Store className="size-4" /> Kelola UMKM ({umkms.length})
            </button>
          </div>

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

          {/* TAB 2: MINAT INVESTASI */}
          {activeTab === "minat" && (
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
                        <th className="px-4 py-3">Mitra & Organisasi</th>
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
                        <tr key={m.id} className="hover:bg-muted/20">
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
                            {m.email && (
                              <div className="mt-0.5 text-[11px] text-muted-foreground">{m.email}</div>
                            )}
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
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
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
                              <AdminContactActions
                                phone={m.contactPhone}
                                email={m.email}
                                preferredContacts={m.preferredContacts}
                                whatsappMessage={`Halo ${m.mitraFullName}, terima kasih telah mengajukan minat kerjasama untuk ${m.umkmName} melalui Lapak UMKM Desa Klepu.`}
                              />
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
                            <div className="inline-flex items-center gap-1 font-semibold text-foreground">
                              <Phone className="size-3 text-muted-foreground" /> {w.phone}
                            </div>
                            {w.email && (
                              <a
                                href={`mailto:${w.email}`}
                                className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary"
                              >
                                <Mail className="size-3" /> {w.email}
                              </a>
                            )}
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
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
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
                              <AdminContactActions
                                phone={w.phone}
                                email={w.email}
                                preferredContacts={w.preferredContacts}
                                whatsappMessage={`Halo ${w.fullName}, terima kasih telah mengajukan permintaan grosir melalui Lapak UMKM Desa Klepu.`}
                              />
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

          {/* TAB 4: MINAT PELUANG BARU */}
          {activeTab === "peluang" && (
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
                            <div className="inline-flex items-center gap-1 font-semibold text-foreground">
                              <Phone className="size-3 text-muted-foreground" /> {p.phone}
                            </div>
                            {p.email && (
                              <a
                                href={`mailto:${p.email}`}
                                className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary"
                              >
                                <Mail className="size-3" /> {p.email}
                              </a>
                            )}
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
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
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
                              <AdminContactActions
                                phone={p.phone}
                                email={p.email}
                                preferredContacts={p.preferredContacts}
                                whatsappMessage={`Halo ${p.fullName}, terima kasih telah menyatakan minat pada peluang ${p.potentialTitle} di Desa Klepu.`}
                              />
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

      <SiteFooter />
    </div>
  );
}
