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
import {
  formatIndonesianPhoneDisplay,
  isValidIndonesianPhone,
  type ContactMethod,
} from "@/lib/contact-utils";
import type {
  AdminPotentialInterestItem,
  AdminPotentialInterestMutationInput,
  AdminPotentialItem,
} from "@/lib/admin.functions";
import { AlertCircle, Save, Sparkles } from "lucide-react";

interface AdminPotentialInterestFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  interest: AdminPotentialInterestItem | null;
  potentials: AdminPotentialItem[];
  onSubmit: (data: AdminPotentialInterestMutationInput, editId?: string) => Promise<void>;
  isSaving: boolean;
}

const CUSTOM_CHOICE = "__custom__";

export function AdminPotentialInterestFormDialog({
  isOpen,
  onClose,
  interest,
  potentials,
  onSubmit,
  isSaving,
}: AdminPotentialInterestFormDialogProps) {
  const isEditing = Boolean(interest?.id);

  const [selectedPotentialId, setSelectedPotentialId] = React.useState<string>("");
  const [customTitle, setCustomTitle] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [preferredContacts, setPreferredContacts] = React.useState<ContactMethod[]>(["whatsapp"]);
  const [status, setStatus] = React.useState<AdminPotentialInterestItem["status"]>("baru");
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (interest) {
      const matched = interest.potentialId
        ? potentials.find((p) => p.id === interest.potentialId)
        : potentials.find((p) => p.title === interest.potentialTitle);
      if (matched) {
        setSelectedPotentialId(matched.id);
        setCustomTitle(matched.title);
      } else {
        setSelectedPotentialId(CUSTOM_CHOICE);
        setCustomTitle(interest.potentialTitle || "");
      }
      setFullName(interest.fullName || "");
      setPhone(formatIndonesianPhoneDisplay(interest.phone || ""));
      setEmail(interest.email || "");
      setPreferredContacts(
        interest.preferredContacts && interest.preferredContacts.length > 0
          ? interest.preferredContacts
          : ["whatsapp"],
      );
      setStatus(interest.status || "baru");
      setNotes(interest.notes || "");
    } else {
      const first = potentials[0];
      if (first) {
        setSelectedPotentialId(first.id);
        setCustomTitle(first.title);
      } else {
        setSelectedPotentialId(CUSTOM_CHOICE);
        setCustomTitle("");
      }
      setFullName("");
      setPhone("");
      setEmail("");
      setPreferredContacts(["whatsapp"]);
      setStatus("baru");
      setNotes("");
    }
  }, [isOpen, interest, potentials]);

  const handlePotentialSelect = (val: string) => {
    setSelectedPotentialId(val);
    if (val !== CUSTOM_CHOICE) {
      const found = potentials.find((p) => p.id === val);
      if (found) setCustomTitle(found.title);
    } else {
      setCustomTitle("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const isCustom = selectedPotentialId === CUSTOM_CHOICE;
    const chosenPotential = isCustom ? undefined : potentials.find((p) => p.id === selectedPotentialId);
    const resolvedTitle = isCustom ? customTitle.trim() : chosenPotential?.title || customTitle.trim();

    if (!resolvedTitle) {
      setError("Harap pilih topik peluang atau tuliskan ide usaha yang diminati.");
      return;
    }
    if (fullName.trim().length < 2) {
      setError("Harap isi nama lengkap pendaftar.");
      return;
    }
    if (!isValidIndonesianPhone(phone)) {
      setError("Nomor HP / WhatsApp harus diawali 08 atau 628 (10–13 digit).");
      return;
    }
    if (preferredContacts.length === 0) {
      setError("Pilih minimal satu cara komunikasi.");
      return;
    }
    if (preferredContacts.includes("email") && !email.trim()) {
      setError("Harap isi alamat email karena Email dipilih sebagai cara komunikasi.");
      return;
    }

    await onSubmit(
      {
        potentialId: chosenPotential?.id ?? null,
        potentialTitle: resolvedTitle,
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        preferredContacts,
        notes: notes.trim() || null,
        status,
      },
      interest?.id,
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto rounded-3xl p-6">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700">
              <Sparkles className="size-5" />
            </div>
            <div>
              <DialogTitle className="font-display text-lg font-bold">
                {isEditing ? "Edit Catatan Minat Peluang" : "Catat Pendaftar Minat Peluang"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Catat calon perintis atau mitra yang tertarik merintis peluang usaha baru di Desa Klepu.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-2 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="adm-pi-topic" className="text-xs font-semibold">
              Topik Peluang Usaha *
            </Label>
            <select
              id="adm-pi-topic"
              value={selectedPotentialId}
              onChange={(e) => handlePotentialSelect(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
            >
              {potentials.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
              <option value={CUSTOM_CHOICE}>Ide Usaha Lain / Tulis Manual...</option>
            </select>
          </div>

          {selectedPotentialId === CUSTOM_CHOICE && (
            <div className="space-y-1.5">
              <Label htmlFor="adm-pi-custom-title" className="text-xs font-semibold">
                Judul Ide / Peluang Usaha *
              </Label>
              <Input
                id="adm-pi-custom-title"
                required
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Contoh: Budidaya Jamur Tiram atau Wisata Edukasi Kebun"
                className="rounded-xl text-xs"
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="adm-pi-name" className="text-xs font-semibold">
                Nama Lengkap Pendaftar *
              </Label>
              <Input
                id="adm-pi-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama calon mitra / penggerak"
                className="rounded-xl text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adm-pi-status" className="text-xs font-semibold">
                Status Tindak Lanjut *
              </Label>
              <select
                id="adm-pi-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as AdminPotentialInterestItem["status"])}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
              >
                <option value="baru">Baru Masuk</option>
                <option value="dihubungi">Sudah Dihubungi</option>
                <option value="selesai">Selesai / Jalan</option>
                <option value="dibatalkan">Dibatalkan</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="adm-pi-phone" className="text-xs font-semibold">
                Nomor HP / WhatsApp *
              </Label>
              <Input
                id="adm-pi-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(formatIndonesianPhoneDisplay(e.target.value))}
                placeholder="0812-3456-7890"
                className="rounded-xl text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adm-pi-email" className="text-xs font-semibold">
                {preferredContacts.includes("email") ? "Email Aktif *" : "Email (Opsional)"}
              </Label>
              <Input
                id="adm-pi-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Boleh dikosongkan"
                className="rounded-xl text-xs"
              />
            </div>
          </div>

          <ContactPreferencePicker value={preferredContacts} onChange={setPreferredContacts} />

          <div className="space-y-1.5">
            <Label htmlFor="adm-pi-notes" className="text-xs font-semibold">
              Rencana / Catatan Diskusi
            </Label>
            <Textarea
              id="adm-pi-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Siap menyiapkan lahan keluarga atau butuh pendampingan teknis produksi..."
              className="rounded-xl text-xs"
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSaving}>
              Batal
            </Button>
            <Button type="submit" variant="clay" disabled={isSaving} className="gap-2 font-bold">
              <Save className="size-4" />
              {isSaving ? "Menyimpan..." : isEditing ? "Simpan Perubahan" : "Simpan Catatan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

