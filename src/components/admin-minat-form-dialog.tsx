import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ContactPreferencePicker } from "@/components/contact-preference-picker";
import { formatIndonesianPhoneDisplay, type ContactMethod } from "@/lib/contact-utils";
import type { AdminMinatItem, AdminMinatMutationInput } from "@/lib/admin.functions";
import type { Umkm } from "@/lib/umkm-data";
import { AlertCircle, Briefcase, Save } from "lucide-react";

interface AdminMinatFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  minat: AdminMinatItem | null;
  umkmList: Umkm[];
  onSubmit: (data: AdminMinatMutationInput, editId?: string) => Promise<void>;
  isSaving: boolean;
}

const VALID_INVESTMENT_TYPES = [
  "modal_kerja",
  "pengadaan_alat",
  "bagi_hasil",
  "kemitraan_distribusi",
  "lainnya",
] as const;

type InvestmentType = (typeof VALID_INVESTMENT_TYPES)[number];

function toInvestmentType(val?: string): InvestmentType {
  if (val && (VALID_INVESTMENT_TYPES as readonly string[]).includes(val)) {
    return val as InvestmentType;
  }
  return "modal_kerja";
}

export function AdminMinatFormDialog({
  isOpen,
  onClose,
  minat,
  umkmList,
  onSubmit,
  isSaving,
}: AdminMinatFormDialogProps) {
  const isEditing = Boolean(minat?.id);

  const [umkmId, setUmkmId] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [mitraType, setMitraType] = React.useState<"personal" | "organisasi" | "persero">("personal");
  const [organizationName, setOrganizationName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [preferredContacts, setPreferredContacts] = React.useState<ContactMethod[]>(["whatsapp"]);
  const [investmentType, setInvestmentType] = React.useState<InvestmentType>("modal_kerja");
  const [targetItem, setTargetItem] = React.useState("");
  const [nominal, setNominal] = React.useState("");
  const [status, setStatus] = React.useState<AdminMinatItem["status"]>("disetujui");
  const [notes, setNotes] = React.useState("");
  const [adminNotes, setAdminNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (minat) {
      setUmkmId(minat.umkmId);
      setFullName(minat.mitraFullName);
      setMitraType(minat.mitraType || "personal");
      setOrganizationName(minat.organizationName || "");
      setPhone(formatIndonesianPhoneDisplay(minat.contactPhone || ""));
      setEmail(minat.email || "");
      setPreferredContacts(
        minat.preferredContacts && minat.preferredContacts.length > 0 ? minat.preferredContacts : ["whatsapp"],
      );
      setInvestmentType(toInvestmentType(minat.investmentType));
      setTargetItem(minat.targetItem || "");
      setNominal(minat.nominalInvestment ? String(minat.nominalInvestment) : "");
      setStatus(minat.status);
      setNotes(minat.notes || "");
      setAdminNotes(minat.adminNotes || "");
    } else {
      setUmkmId(umkmList[0]?.id || "");
      setFullName("");
      setMitraType("personal");
      setOrganizationName("");
      setPhone("");
      setEmail("");
      setPreferredContacts(["whatsapp"]);
      setInvestmentType("modal_kerja");
      setTargetItem("");
      setNominal("");
      setStatus("disetujui");
      setNotes("");
      setAdminNotes("");
    }
  }, [isOpen, minat, umkmList]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!umkmId) {
      setError("Pilih UMKM tujuan terlebih dahulu.");
      return;
    }
    if (fullName.trim().length < 2) {
      setError("Nama mitra / investor wajib diisi.");
      return;
    }
    if (mitraType !== "personal" && !organizationName.trim()) {
      setError("Nama perusahaan / organisasi wajib diisi.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 6) {
      setError("Nomor HP / WhatsApp tidak valid.");
      return;
    }
    if (!notes.trim()) {
      setError("Uraian singkat kontrak atau kerjasama wajib diisi.");
      return;
    }

    const parsedNominal = nominal.trim() ? Number(nominal.replace(/[^0-9]/g, "")) : null;

    await onSubmit(
      {
        umkmId,
        fullName: fullName.trim(),
        mitraType,
        organizationName: mitraType !== "personal" ? organizationName.trim() : null,
        email: email.trim() || null,
        preferredContacts,
        investmentType,
        targetItem: targetItem.trim() || null,
        nominalInvestment: parsedNominal,
        status,
        notes: notes.trim(),
        contactPhone: phone.trim(),
        adminNotes: adminNotes.trim() || null,
      },
      minat?.id,
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto rounded-3xl p-6 sm:p-8">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-xl font-bold">
            <Briefcase className="size-5 text-primary" />
            {isEditing ? "Edit Data Minat / Kontrak" : "Catat Minat / Kontrak Manual"}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {isEditing
              ? "Perbarui detail pengajuan atau nilai kesepakatan investasi."
              : "Gunakan form ini untuk mencatat kesepakatan kerjasama yang masuk lewat WhatsApp atau pertemuan langsung agar perhitungan modal tetap akurat."}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="am-umkm" className="text-xs font-semibold">
                UMKM Tujuan *
              </Label>
              <select
                id="am-umkm"
                value={umkmId}
                onChange={(e) => setUmkmId(e.target.value)}
                required
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
              >
                <option value="">Pilih UMKM</option>
                {umkmList.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="am-status" className="text-xs font-semibold">
                Status Kesepakatan *
              </Label>
              <select
                id="am-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as AdminMinatItem["status"])}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-semibold"
              >
                <option value="menunggu_konfirmasi">Menunggu Konfirmasi</option>
                <option value="dalam_diskusi">Dalam Diskusi</option>
                <option value="disetujui">Disetujui (Masuk Hitungan Dana)</option>
                <option value="selesai">Selesai / Terealisasi</option>
                <option value="ditolak">Ditolak / Batal</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="am-fullname" className="text-xs font-semibold">
                Nama Mitra / Investor *
              </Label>
              <Input
                id="am-fullname"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama lengkap pemodal / mitra"
                className="rounded-xl text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="am-mitra-type" className="text-xs font-semibold">
                Jenis Mitra *
              </Label>
              <select
                id="am-mitra-type"
                value={mitraType}
                onChange={(e) => setMitraType(e.target.value as "personal" | "organisasi" | "persero")}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
              >
                <option value="personal">Perorangan</option>
                <option value="organisasi">Organisasi / Komunitas / CSR</option>
                <option value="persero">Perusahaan / PT / CV</option>
              </select>
            </div>
          </div>

          {mitraType !== "personal" && (
            <div className="space-y-1.5">
              <Label htmlFor="am-org" className="text-xs font-semibold">
                Nama Perusahaan / Instansi *
              </Label>
              <Input
                id="am-org"
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="misal: PT Makmur Sejahtera"
                className="rounded-xl text-xs"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="am-phone" className="text-xs font-semibold">
                Nomor HP / WhatsApp *
              </Label>
              <Input
                id="am-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(formatIndonesianPhoneDisplay(e.target.value))}
                placeholder="0812-3456-7890"
                className="rounded-xl text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="am-email" className="text-xs font-semibold">
                Email (Opsional)
              </Label>
              <Input
                id="am-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Boleh dikosongkan"
                className="rounded-xl text-xs"
              />
            </div>
          </div>

          <ContactPreferencePicker
            value={preferredContacts}
            onChange={setPreferredContacts}
            label="Cara Hubungi Pilihan Mitra *"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="am-type" className="text-xs font-semibold">
                Bentuk Kerjasama
              </Label>
              <select
                id="am-type"
                value={investmentType}
                onChange={(e) => setInvestmentType(e.target.value as InvestmentType)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
              >
                <option value="modal_kerja">Modal Kerja</option>
                <option value="pengadaan_alat">Pengadaan Alat</option>
                <option value="bagi_hasil">Bagi Hasil</option>
                <option value="kemitraan_distribusi">Distribusi / Pemasaran</option>
                <option value="lainnya">Lainnya</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="am-target" className="text-xs font-semibold">
                Objek / Alat (Opsional)
              </Label>
              <Input
                id="am-target"
                value={targetItem}
                onChange={(e) => setTargetItem(e.target.value)}
                placeholder="misal: Mesin sangrai"
                className="rounded-xl text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="am-nominal" className="text-xs font-semibold">
                Nilai Modal / Kontrak (Rp)
              </Label>
              <Input
                id="am-nominal"
                type="number"
                min={0}
                value={nominal}
                onChange={(e) => setNominal(e.target.value)}
                placeholder="misal: 25000000"
                className="rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="am-notes" className="text-xs font-semibold">
              Uraian Kerjasama / Sumber Kesepakatan *
            </Label>
            <Textarea
              id="am-notes"
              rows={3}
              required
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="misal: Kesepakatan lewat WhatsApp pada 28 Nov untuk pengadaan mesin sangrai kapasitas 5kg..."
              className="rounded-xl text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="am-admin-notes" className="text-xs font-semibold">
              Catatan Internal Pengelola (Opsional)
            </Label>
            <Textarea
              id="am-admin-notes"
              rows={2}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="Catatan tambahan untuk pengurus desa..."
              className="rounded-xl text-xs"
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSaving}>
              Batal
            </Button>
            <Button type="submit" variant="clay" size="sm" disabled={isSaving} className="gap-1.5 font-bold">
              <Save className="size-3.5" />
              {isSaving ? "Menyimpan..." : isEditing ? "Simpan Perubahan" : "Simpan Data Kontrak"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

