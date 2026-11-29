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
import type { AdminWholesaleItem, AdminWholesaleMutationInput } from "@/lib/admin.functions";
import type { Umkm } from "@/lib/umkm-data";
import { cn } from "@/lib/utils";
import { AlertCircle, Plus, Save, ShoppingBag, X } from "lucide-react";

interface AdminWholesaleFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  wholesale: AdminWholesaleItem | null;
  umkmList: Umkm[];
  onSubmit: (data: AdminWholesaleMutationInput, editId?: string) => Promise<void>;
  isSaving: boolean;
}

const units = ["pcs", "kemasan", "kg", "liter", "dus"] as const;

interface ProductChoice {
  choiceKey: string;
  umkmId: string;
  productName: string;
  label: string;
  unit?: string;
}

interface WholesaleRowState {
  key: number;
  choiceKey: string;
  umkmId: string;
  productName: string;
  quantity: string;
  unit: string;
}

function buildUmkmProductChoices(umkmList: Umkm[]): ProductChoice[] {
  const choices: ProductChoice[] = [];
  for (const u of umkmList) {
    const mainName = `${u.product} (${u.name})`;
    choices.push({
      choiceKey: `main::${u.id}`,
      umkmId: u.id,
      productName: mainName,
      label: mainName,
    });
    for (const ep of u.extraProducts ?? []) {
      const extraName = `${ep.name} (${u.name})`;
      choices.push({
        choiceKey: `extra::${u.id}::${ep.id}`,
        umkmId: u.id,
        productName: extraName,
        label: `${extraName} — Produk Tambahan`,
        ...(ep.unit ? { unit: ep.unit } : {}),
      });
    }
  }
  return choices;
}

export function AdminWholesaleFormDialog({
  isOpen,
  onClose,
  wholesale,
  umkmList,
  onSubmit,
  isSaving,
}: AdminWholesaleFormDialogProps) {
  const isEditing = Boolean(wholesale?.id);
  const productChoices = React.useMemo(() => buildUmkmProductChoices(umkmList), [umkmList]);

  const [requesterType, setRequesterType] = React.useState<"personal" | "organisasi">("personal");
  const [fullName, setFullName] = React.useState("");
  const [organizationName, setOrganizationName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [preferredContacts, setPreferredContacts] = React.useState<ContactMethod[]>(["whatsapp"]);
  const [status, setStatus] = React.useState<AdminWholesaleItem["status"]>("baru");
  const [notes, setNotes] = React.useState("");
  const [items, setItems] = React.useState<WholesaleRowState[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const nextKey = React.useRef(1);

  React.useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (wholesale) {
      setRequesterType(wholesale.requesterType || "personal");
      setFullName(wholesale.fullName || "");
      setOrganizationName(wholesale.organizationName || "");
      setPhone(formatIndonesianPhoneDisplay(wholesale.phone || ""));
      setEmail(wholesale.email || "");
      setPreferredContacts(
        wholesale.preferredContacts && wholesale.preferredContacts.length > 0
          ? wholesale.preferredContacts
          : ["whatsapp"],
      );
      setStatus(wholesale.status || "baru");
      setNotes(wholesale.notes || "");

      if (wholesale.items && wholesale.items.length > 0) {
        setItems(
          wholesale.items.map((it) => {
            const matched = productChoices.find(
              (c) =>
                (it.umkmId ? c.umkmId === it.umkmId : true) && c.productName === it.productName,
            ) ?? (it.umkmId ? productChoices.find((c) => c.umkmId === it.umkmId) : undefined);

            const legacyKey = `legacy::${it.umkmId || umkmList[0]?.id || ""}::${it.productName}`;
            return {
              key: nextKey.current++,
              choiceKey: matched?.choiceKey ?? legacyKey,
              umkmId: matched?.umkmId ?? it.umkmId ?? umkmList[0]?.id ?? "",
              productName: it.productName,
              quantity: String(it.quantity),
              unit: it.unit || "pcs",
            };
          }),
        );
      } else {
        setItems([
          {
            key: nextKey.current++,
            choiceKey: "",
            umkmId: "",
            productName: "",
            quantity: "",
            unit: "pcs",
          },
        ]);
      }
    } else {
      setRequesterType("personal");
      setFullName("");
      setOrganizationName("");
      setPhone("");
      setEmail("");
      setPreferredContacts(["whatsapp"]);
      setStatus("baru");
      setNotes("");
      setItems([
        {
          key: nextKey.current++,
          choiceKey: productChoices[0]?.choiceKey ?? "",
          umkmId: productChoices[0]?.umkmId ?? "",
          productName: productChoices[0]?.productName ?? "",
          quantity: "",
          unit: productChoices[0]?.unit || "pcs",
        },
      ]);
    }
  }, [isOpen, wholesale, productChoices, umkmList]);

  const updateRow = (key: number, patch: Partial<WholesaleRowState>) =>
    setItems((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const selectChoice = (key: number, choiceKey: string) => {
    const found = productChoices.find((c) => c.choiceKey === choiceKey);
    if (!found) {
      if (choiceKey.startsWith("legacy::")) {
        const [, rawUmkmId = "", ...rest] = choiceKey.split("::");
        updateRow(key, {
          choiceKey,
          umkmId: rawUmkmId,
          productName: rest.join("::"),
        });
      } else {
        updateRow(key, { choiceKey: "", umkmId: "", productName: "" });
      }
      return;
    }
    updateRow(key, {
      choiceKey: found.choiceKey,
      umkmId: found.umkmId,
      productName: found.productName,
      ...(found.unit ? { unit: found.unit } : {}),
    });
  };

  const addRow = () =>
    setItems((rows) => [
      ...rows,
      { key: nextKey.current++, choiceKey: "", umkmId: "", productName: "", quantity: "", unit: "pcs" },
    ]);

  const removeRow = (key: number) => setItems((rows) => rows.filter((r) => r.key !== key));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError("Harap isi nama pemesan minimal 2 karakter.");
      return;
    }
    if (requesterType === "organisasi" && !organizationName.trim()) {
      setError("Harap isi nama toko, warung, atau instansi.");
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

    const filled = items.filter((row) => row.umkmId && row.productName);
    if (filled.length === 0) {
      setError("Pilih minimal satu produk pesanan.");
      return;
    }
    if (filled.some((row) => !(Number(row.quantity) > 0))) {
      setError("Isi jumlah pesanan lebih dari 0 untuk setiap produk.");
      return;
    }

    await onSubmit(
      {
        requesterType,
        fullName: fullName.trim(),
        organizationName: requesterType === "organisasi" ? organizationName.trim() : null,
        phone: phone.trim(),
        email: email.trim() || null,
        preferredContacts,
        notes: notes.trim() || null,
        status,
        items: filled.map((row) => ({
          umkmId: row.umkmId,
          productName: row.productName,
          quantity: Number(row.quantity),
          unit: row.unit,
        })),
      },
      wholesale?.id,
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto rounded-3xl p-6">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <ShoppingBag className="size-5" />
            </div>
            <div>
              <DialogTitle className="font-display text-lg font-bold">
                {isEditing ? "Edit Catatan Pesanan Grosir" : "Catat Pesanan Grosir Baru"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Gunakan formulir ini untuk mencatat pesanan kulakan yang masuk lewat WhatsApp, telepon, atau langsung datang ke balai desa.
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
            <Label className="text-xs font-semibold">Jenis Pemesan *</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["personal", "organisasi"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setRequesterType(type)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs font-semibold transition-colors",
                    requesterType === type
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-input text-muted-foreground hover:bg-muted/40",
                  )}
                >
                  {type === "personal" ? "Perorangan / Pribadi" : "Toko / Warung / Usaha"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="adm-ws-name" className="text-xs font-semibold">
                Nama Lengkap Pemesan *
              </Label>
              <Input
                id="adm-ws-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama lengkap pembeli"
                className="rounded-xl text-xs"
              />
            </div>

            {requesterType === "organisasi" ? (
              <div className="space-y-1.5">
                <Label htmlFor="adm-ws-org" className="text-xs font-semibold">
                  Nama Toko / Warung / Instansi *
                </Label>
                <Input
                  id="adm-ws-org"
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="Contoh: Toko Oleh-oleh Barokah"
                  className="rounded-xl text-xs"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="adm-ws-status" className="text-xs font-semibold">
                  Status Pesanan *
                </Label>
                <select
                  id="adm-ws-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AdminWholesaleItem["status"])}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
                >
                  <option value="baru">Baru Masuk</option>
                  <option value="dihubungi">Sudah Dihubungi</option>
                  <option value="selesai">Selesai / Terkirim</option>
                  <option value="dibatalkan">Dibatalkan</option>
                </select>
              </div>
            )}
          </div>

          {requesterType === "organisasi" && (
            <div className="space-y-1.5">
              <Label htmlFor="adm-ws-status-org" className="text-xs font-semibold">
                Status Pesanan *
              </Label>
              <select
                id="adm-ws-status-org"
                value={status}
                onChange={(e) => setStatus(e.target.value as AdminWholesaleItem["status"])}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
              >
                <option value="baru">Baru Masuk</option>
                <option value="dihubungi">Sudah Dihubungi</option>
                <option value="selesai">Selesai / Terkirim</option>
                <option value="dibatalkan">Dibatalkan</option>
              </select>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="adm-ws-phone" className="text-xs font-semibold">
                Nomor HP / WhatsApp Aktif *
              </Label>
              <Input
                id="adm-ws-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(formatIndonesianPhoneDisplay(e.target.value))}
                placeholder="0812-3456-7890"
                className="rounded-xl text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adm-ws-email" className="text-xs font-semibold">
                {preferredContacts.includes("email") ? "Email Aktif *" : "Email (Opsional)"}
              </Label>
              <Input
                id="adm-ws-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Boleh dikosongkan"
                className="rounded-xl text-xs"
              />
            </div>
          </div>

          <ContactPreferencePicker value={preferredContacts} onChange={setPreferredContacts} />

          <fieldset className="space-y-2 rounded-2xl border border-border bg-muted/20 p-3.5">
            <legend className="px-1 text-xs font-bold text-foreground">Daftar Produk Pesanan *</legend>
            {items.map((row, idx) => (
              <div key={row.key} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_5.5rem_5.5rem_auto] sm:items-center">
                <select
                  aria-label={`Produk ${idx + 1}`}
                  value={row.choiceKey}
                  onChange={(e) => selectChoice(row.key, e.target.value)}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
                >
                  <option value="">-- Pilih produk UMKM --</option>
                  {row.choiceKey.startsWith("legacy::") && (
                    <option value={row.choiceKey}>{row.productName}</option>
                  )}
                  {productChoices.map((c) => (
                    <option key={c.choiceKey} value={c.choiceKey}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  min={1}
                  placeholder="Jumlah"
                  value={row.quantity}
                  onChange={(e) => updateRow(row.key, { quantity: e.target.value })}
                  className="rounded-xl text-xs"
                />
                <select
                  value={row.unit}
                  onChange={(e) => updateRow(row.key, { unit: e.target.value })}
                  className="w-full rounded-xl border border-input bg-background px-2.5 py-2 text-xs font-medium"
                >
                  {row.unit && !(units as readonly string[]).includes(row.unit) && (
                    <option value={row.unit}>{row.unit}</option>
                  )}
                  {units.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeRow(row.key)}
                  disabled={items.length === 1}
                  className="size-8 text-muted-foreground hover:text-destructive"
                  aria-label="Hapus baris produk"
                >
                  <X className="size-4" />
                </Button>
              </div>
            ))}
            {items.length < 30 && (
              <Button type="button" variant="ghost" size="sm" onClick={addRow} className="gap-1.5 text-xs text-primary">
                <Plus className="size-3.5" /> Tambah Baris Produk
              </Button>
            )}
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="adm-ws-notes" className="text-xs font-semibold">
              Alamat Pengiriman / Catatan Pesanan
            </Label>
            <Textarea
              id="adm-ws-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Alamat tujuan kirim, tanggal dibutuhkan, atau catatan kemasan..."
              className="rounded-xl text-xs"
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSaving}>
              Batal
            </Button>
            <Button type="submit" variant="clay" disabled={isSaving} className="gap-2 font-bold">
              <Save className="size-4" />
              {isSaving ? "Menyimpan..." : isEditing ? "Simpan Perubahan" : "Catat Pesanan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

