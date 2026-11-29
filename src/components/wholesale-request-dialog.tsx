import * as React from "react";
import { AlertCircle, ArrowRight, CheckCircle2, MessageCircle, Plus, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ContactPreferencePicker } from "@/components/contact-preference-picker";
import {
  buildCustomWaUrl,
  formatIndonesianPhoneDisplay,
  formatRefCode,
  isValidIndonesianPhone,
  type ContactMethod,
} from "@/lib/contact-utils";
import type { Umkm } from "@/lib/umkm-data";
import { submitWholesaleRequestServerFn } from "@/lib/wholesale.functions";
import { cn } from "@/lib/utils";

const units = ["pcs", "kemasan", "kg", "liter", "dus"] as const;

interface ProductChoice {
  choiceKey: string;
  umkmId: string;
  productName: string;
  label: string;
  unit?: string;
}

function buildProductChoices(umkmList: Umkm[]): ProductChoice[] {
  const choices: ProductChoice[] = [];
  for (const item of umkmList) {
    const mainName = `${item.product} (${item.name})`;
    choices.push({
      choiceKey: `main::${item.id}`,
      umkmId: item.id,
      productName: mainName,
      label: mainName,
    });
    for (const extra of item.extraProducts ?? []) {
      const extraLabel = `${extra.name} (${item.name})`;
      choices.push({
        choiceKey: `extra::${item.id}::${extra.id}`,
        umkmId: item.id,
        productName: extraLabel,
        label: `${extraLabel} — Produk Tambahan`,
        ...(extra.unit ? { unit: extra.unit } : {}),
      });
    }
  }
  return choices;
}

interface ItemRow {
  key: number;
  choiceKey: string;
  umkmId: string;
  productName: string;
  quantity: string;
  unit: string;
}

const selectClass = "w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium";

export function WholesaleRequestDialog({
  umkmList,
  initialUmkmId,
  initialProductName,
  initialQty,
  initialUnit,
  trigger,
}: {
  umkmList: Umkm[];
  initialUmkmId?: string;
  initialProductName?: string;
  initialQty?: number;
  initialUnit?: string;
  trigger?: React.ReactNode;
}) {
  const productChoices = React.useMemo(() => buildProductChoices(umkmList), [umkmList]);

  const buildInitialRow = React.useCallback(
    (rowKey: number): ItemRow => {
      if (initialUmkmId) {
        const matched =
          (initialProductName
            ? productChoices.find(
                (c) => c.umkmId === initialUmkmId && c.productName === initialProductName,
              )
            : undefined) ?? productChoices.find((c) => c.choiceKey === `main::${initialUmkmId}`);
        if (matched) {
          return {
            key: rowKey,
            choiceKey: matched.choiceKey,
            umkmId: matched.umkmId,
            productName: matched.productName,
            quantity: initialQty ? String(initialQty) : "",
            unit: initialUnit || matched.unit || "pcs",
          };
        }
      }
      return {
        key: rowKey,
        choiceKey: "",
        umkmId: "",
        productName: "",
        quantity: initialQty ? String(initialQty) : "",
        unit: initialUnit || "pcs",
      };
    },
    [initialProductName, initialQty, initialUmkmId, initialUnit, productChoices],
  );

  const [open, setOpen] = React.useState(false);
  const [requesterType, setRequesterType] = React.useState<"personal" | "organisasi">("personal");
  const [fullName, setFullName] = React.useState("");
  const [organizationName, setOrganizationName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [preferredContacts, setPreferredContacts] = React.useState<ContactMethod[]>(["whatsapp"]);
  const [notes, setNotes] = React.useState("");
  const [honeypot, setHoneypot] = React.useState("");
  const [items, setItems] = React.useState<ItemRow[]>(() => [buildInitialRow(0)]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submittedId, setSubmittedId] = React.useState<string | null>(null);
  const [isSuccess, setIsSuccess] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const nextKey = React.useRef(1);
  const emailRequired = preferredContacts.includes("email");

  const updateItem = (key: number, patch: Partial<ItemRow>) =>
    setItems((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const selectChoice = (key: number, choiceKey: string) => {
    const found = productChoices.find((c) => c.choiceKey === choiceKey);
    if (!found) {
      updateItem(key, { choiceKey: "", umkmId: "", productName: "" });
      return;
    }
    updateItem(key, {
      choiceKey: found.choiceKey,
      umkmId: found.umkmId,
      productName: found.productName,
    });
  };
  const addItem = () =>
    setItems((rows) => [
      ...rows,
      { key: nextKey.current++, choiceKey: "", umkmId: "", productName: "", quantity: "", unit: "pcs" },
    ]);
  const removeItem = (key: number) => setItems((rows) => rows.filter((row) => row.key !== key));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Silent honeypot discard for automated bots
    if (honeypot.trim().length > 0) {
      setIsSuccess(true);
      return;
    }

    if (fullName.trim().length < 2) {
      setError("Harap isi nama lengkap Anda.");
      return;
    }

    if (requesterType === "organisasi" && !organizationName.trim()) {
      setError("Harap isi nama toko / warung / instansi.");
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

    if (emailRequired && !email.trim()) {
      setError("Harap isi alamat email karena Anda memilih dihubungi lewat Email.");
      return;
    }

    const filled = items.filter((row) => row.umkmId && row.productName);
    if (filled.length === 0) {
      setError("Pilih minimal satu produk yang dibutuhkan.");
      return;
    }
    if (filled.some((row) => !(Number(row.quantity) > 0))) {
      setError("Isi jumlah untuk setiap produk yang dipilih.");
      return;
    }

    setIsSubmitting(true);
    const res = await submitWholesaleRequestServerFn({
      data: {
        requesterType,
        fullName: fullName.trim(),
        organizationName: requesterType === "organisasi" ? organizationName.trim() : null,
        phone: phone.trim(),
        email: email.trim() || null,
        preferredContacts,
        notes: notes.trim() || null,
        items: filled.map((row) => ({
          umkmId: row.umkmId,
          productName: row.productName,
          quantity: Number(row.quantity),
          unit: row.unit,
        })),
      },
    });
    setIsSubmitting(false);

    if (res.success) {
      setSubmittedId(res.id ?? null);
      setIsSuccess(true);
    } else {
      setError(res.error || "Gagal mengirim permintaan grosir.");
    }
  };

  const handleOpenChange = (value: boolean) => {
    setOpen(value);
    if (!value && isSuccess) {
      setIsSuccess(false);
      setSubmittedId(null);
      setError(null);
      setFullName("");
      setOrganizationName("");
      setPhone("");
      setEmail("");
      setPreferredContacts(["whatsapp"]);
      setNotes("");
      setHoneypot("");
      setItems([buildInitialRow(nextKey.current++)]);
    }
  };

  const refCode = formatRefCode(submittedId);
  const firstSelectedUmkm = umkmList.find((u) => items.some((row) => row.umkmId === u.id) && u.whatsapp);
  const waConfirmUrl = buildCustomWaUrl(
    firstSelectedUmkm?.whatsapp,
    `Halo Admin Lapak UMKM Klepu, saya ${fullName.trim() || "Pembeli"}. Saya baru saja mengirim pesanan kulakan/grosir${refCode ? ` (${refCode})` : ""}.`,
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="clay" size="lg">
            Pesan Kulakan / Grosir <ArrowRight className="size-4" />
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-3xl sm:p-8">
        {isSuccess ? (
          <div className="py-6 text-center">
            <span className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
              <CheckCircle2 className="size-7" />
            </span>
            <DialogTitle className="font-display text-2xl font-bold">Pesanan Anda Sudah Kami Terima</DialogTitle>
            {refCode && (
              <p className="mt-2 inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                Kode Pesanan: {refCode}
              </p>
            )}
            <DialogDescription className="mt-2 text-sm text-muted-foreground">
              Terima kasih. Pengelola UMKM atau pengurus desa akan segera menghubungi Anda sesuai pilihan kontak
              untuk konfirmasi stok dan pengiriman.
            </DialogDescription>
            <div className="mt-6 flex flex-col gap-2">
              {waConfirmUrl && (
                <Button asChild variant="clay" className="w-full font-bold">
                  <a href={waConfirmUrl} target="_blank" rel="noreferrer">
                    <MessageCircle className="size-4" /> Ingin respon lebih cepat? Konfirmasi via WhatsApp
                  </a>
                </Button>
              )}
              <Button variant={waConfirmUrl ? "outline" : "clay"} onClick={() => handleOpenChange(false)}>
                Tutup
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <DialogHeader className="text-left">
              <DialogTitle className="font-display text-xl font-bold">Formulir Pesanan Kulakan / Grosir</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Tuliskan produk dan jumlah yang Anda perlukan. Pengelola akan mengecek stok dan menghubungi Anda.
              </DialogDescription>
            </DialogHeader>

            {error && (
              <div className="my-3 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {/* Hidden honeypot input against spam bots */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="ws-website">Website</label>
                <input
                  id="ws-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold">Pesan Sebagai *</span>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Jenis pemohon">
                  {(["personal", "organisasi"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={requesterType === type}
                      onClick={() => setRequesterType(type)}
                      className={cn(
                        "rounded-xl border px-3 py-2 text-xs font-semibold transition-colors",
                        requesterType === type
                          ? "border-primary bg-primary/5 text-primary"
                          : "border-input text-muted-foreground hover:bg-muted/40",
                      )}
                    >
                      {type === "personal" ? "Perorangan / Pribadi" : "Toko / Warung / Usaha"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ws-name" className="text-xs font-semibold">
                  Nama lengkap *
                </Label>
                <Input
                  id="ws-name"
                  required
                  maxLength={120}
                  placeholder="Nama Anda"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="rounded-xl text-xs"
                />
              </div>

              {requesterType === "organisasi" && (
                <div className="space-y-1.5">
                  <Label htmlFor="ws-org" className="text-xs font-semibold">
                    Nama toko / warung / instansi *
                  </Label>
                  <Input
                    id="ws-org"
                    required
                    maxLength={160}
                    placeholder="misal: Toko Oleh-oleh Barokah / Warung Bu Siti"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    className="rounded-xl text-xs"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ws-phone" className="text-xs font-semibold">
                    Nomor HP / WhatsApp Aktif *
                  </Label>
                  <Input
                    id="ws-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    maxLength={40}
                    placeholder="0812-3456-7890"
                    value={phone}
                    onChange={(e) => setPhone(formatIndonesianPhoneDisplay(e.target.value))}
                    className="rounded-xl text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ws-email" className="text-xs font-semibold">
                    {emailRequired ? "Email Aktif *" : "Email (Opsional)"}
                  </Label>
                  <Input
                    id="ws-email"
                    type="email"
                    required={emailRequired}
                    maxLength={160}
                    placeholder={emailRequired ? "nama@email.com" : "Boleh dikosongkan"}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="rounded-xl text-xs"
                  />
                </div>
              </div>

              <ContactPreferencePicker value={preferredContacts} onChange={setPreferredContacts} />

              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold">Produk yang dibutuhkan *</legend>
                {items.map((row, index) => (
                  <div key={row.key} className="grid grid-cols-[1fr_5rem_5.5rem_auto] items-center gap-2">
                    <select
                      aria-label={`Produk ${index + 1}`}
                      value={row.choiceKey}
                      onChange={(e) => selectChoice(row.key, e.target.value)}
                      className={selectClass}
                    >
                      <option value="">Pilih produk</option>
                      {productChoices.map((choice) => (
                        <option key={choice.choiceKey} value={choice.choiceKey}>
                          {choice.label}
                        </option>
                      ))}
                    </select>
                    <Input
                      aria-label={`Jumlah produk ${index + 1}`}
                      type="number"
                      min={1}
                      inputMode="numeric"
                      placeholder="Jumlah"
                      value={row.quantity}
                      onChange={(e) => updateItem(row.key, { quantity: e.target.value })}
                      className="rounded-xl text-xs"
                    />
                    <select
                      aria-label={`Satuan produk ${index + 1}`}
                      value={row.unit}
                      onChange={(e) => updateItem(row.key, { unit: e.target.value })}
                      className={selectClass}
                    >
                      {row.unit && !(units as readonly string[]).includes(row.unit) && (
                        <option value={row.unit}>{row.unit}</option>
                      )}
                      {units.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeItem(row.key)}
                      disabled={items.length === 1}
                      className="size-8 text-muted-foreground hover:text-destructive"
                      aria-label={`Hapus produk ${index + 1}`}
                    >
                      <X className="size-3.5" />
                    </Button>
                  </div>
                ))}
                {items.length < 30 && (
                  <Button type="button" variant="ghost" size="sm" onClick={addItem} className="gap-1.5 px-2 text-xs text-primary">
                    <Plus className="size-3.5" /> + Tambah Produk Lain
                  </Button>
                )}
              </fieldset>

              <div className="space-y-1.5">
                <Label htmlFor="ws-notes" className="text-xs font-semibold">
                  Alamat Kirim / Catatan Khusus
                </Label>
                <Textarea
                  id="ws-notes"
                  rows={3}
                  maxLength={1500}
                  placeholder="Tuliskan kota/kecamatan pengiriman, perkiraan tanggal kebutuhan, atau catatan kemasan..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="rounded-xl text-xs"
                />
              </div>

              <Button type="submit" variant="clay" disabled={isSubmitting} className="mt-2 w-full font-bold">
                {isSubmitting ? "Mengirim Pesanan..." : "Kirim Pesanan Sekarang"}
              </Button>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
