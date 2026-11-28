import * as React from "react";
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
import { submitMinatServerFn } from "@/lib/minat.functions";
import { createUploadTargetServerFn } from "@/lib/upload.functions";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { ArrowRight, CheckCircle2, AlertCircle, FileUp, FileText, MessageCircle, X } from "lucide-react";

interface AjukanMinatDialogProps {
  umkmId: string;
  umkmName: string;
  umkmWhatsapp?: string | undefined;
  defaultNominal?: string | undefined;
}

const mitraTypeOptions: ReadonlyArray<{ value: "personal" | "organisasi" | "persero"; label: string }> = [
  { value: "personal", label: "Perorangan" },
  { value: "organisasi", label: "Komunitas / CSR" },
  { value: "persero", label: "Perusahaan / PT" },
];

export function AjukanMinatDialog({ umkmId, umkmName, umkmWhatsapp }: AjukanMinatDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [mitraType, setMitraType] = React.useState<"personal" | "organisasi" | "persero">("personal");
  const [fullName, setFullName] = React.useState("");
  const [organizationName, setOrganizationName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [preferredContacts, setPreferredContacts] = React.useState<ContactMethod[]>(["whatsapp"]);
  const [investmentType, setInvestmentType] = React.useState<
    "modal_kerja" | "pengadaan_alat" | "bagi_hasil" | "kemitraan_distribusi" | "lainnya"
  >("modal_kerja");
  const [targetItem, setTargetItem] = React.useState("");
  const [nominal, setNominal] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [honeypot, setHoneypot] = React.useState("");
  const [proposalFile, setProposalFile] = React.useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submittedId, setSubmittedId] = React.useState<string | null>(null);
  const [isSuccess, setIsSuccess] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const emailRequired = preferredContacts.includes("email");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setProposalFile(null);
      return;
    }

    const name = file.name.toLowerCase();
    const isPdf = name.endsWith(".pdf");
    const isDocx = name.endsWith(".docx");

    if (!isPdf && !isDocx) {
      setError("Format file tidak valid. Hanya dokumen PDF (.pdf) atau Word (.docx) yang diperbolehkan.");
      setProposalFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setError("Ukuran file dokumen proposal maksimal 20 MB.");
      setProposalFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setProposalFile(file);
  };

  const removeFile = () => {
    setProposalFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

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

    if (mitraType !== "personal" && !organizationName.trim()) {
      setError("Harap isi nama instansi / perusahaan / komunitas Anda.");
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

    if (!notes.trim()) {
      setError("Harap isi deskripsi atau catatan kerja sama yang diharapkan.");
      return;
    }

    setIsSubmitting(true);
    let uploadedUrl: string | null = null;
    let uploadedFilename: string | null = null;

    if (proposalFile) {
      const contentType =
        proposalFile.type ||
        (proposalFile.name.toLowerCase().endsWith(".pdf")
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document");

      const target = await createUploadTargetServerFn({
        data: { kind: "proposal", contentType, size: proposalFile.size },
      });
      if (!target.success || !target.target) {
        setIsSubmitting(false);
        setError(target.error || "Gagal menyiapkan unggahan proposal.");
        return;
      }

      const { error: uploadError } = await supabase.storage
        .from(target.target.bucket)
        .uploadToSignedUrl(target.target.path, target.target.uploadToken, proposalFile, { contentType });

      if (uploadError) {
        setIsSubmitting(false);
        setError("Gagal mengunggah proposal. Coba lagi atau kirim tanpa dokumen.");
        return;
      }

      uploadedUrl = target.target.publicUrl;
      uploadedFilename = proposalFile.name;
    }

    const parsedNominal = nominal ? parseFloat(nominal.replace(/[^0-9]/g, "")) : null;

    const res = await submitMinatServerFn({
      data: {
        umkmId,
        fullName: fullName.trim(),
        mitraType,
        organizationName: mitraType !== "personal" ? organizationName.trim() : null,
        email: email.trim() || null,
        preferredContacts,
        investmentType,
        targetItem: targetItem.trim() || null,
        nominalInvestment: parsedNominal,
        notes: notes.trim(),
        contactPhone: phone.trim(),
        proposalUrl: uploadedUrl,
        proposalFilename: uploadedFilename,
      },
    });

    setIsSubmitting(false);

    if (res.success) {
      setSubmittedId(res.id ?? null);
      setIsSuccess(true);
    } else {
      setError(res.error || "Gagal mengirimkan minat investasi.");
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
      setTargetItem("");
      setNotes("");
      setNominal("");
      setHoneypot("");
      setProposalFile(null);
    }
  };

  const refCode = formatRefCode(submittedId);
  const waConfirmUrl = buildCustomWaUrl(
    umkmWhatsapp,
    `Halo Pengelola ${umkmName} / Admin Desa Klepu, saya ${fullName.trim() || "Calon Mitra"}. Saya baru saja mengirim formulir minat kerjasama${refCode ? ` (${refCode})` : ""}.`,
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="clay" size="lg" className="w-full font-bold">
          Berminat Kerjasama Usaha <ArrowRight className="size-4" />
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto max-w-lg rounded-3xl sm:p-8">
        {isSuccess ? (
          <div className="py-6 text-center">
            <span className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-green-500/10 text-green-600">
              <CheckCircle2 className="size-7" />
            </span>
            <DialogTitle className="font-display text-2xl font-bold text-foreground">
              Rencana Kerjasama Berhasil Terkirim!
            </DialogTitle>
            {refCode && (
              <p className="mt-2 inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                Kode Referensi: {refCode}
              </p>
            )}
            <DialogDescription className="mt-2 text-sm text-muted-foreground">
              Pengajuan Anda untuk <strong>{umkmName}</strong> sudah kami simpan. Pengurus Desa Klepu akan meninjau
              dan menghubungi Anda sesuai pilihan kontak yang Anda pilih.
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
              <DialogTitle className="font-display text-xl font-bold">
                Ajukan Minat Kerjasama — {umkmName}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Isi data singkat di bawah tanpa perlu membuat akun. Pengurus desa akan segera menghubungi Anda.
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
                <label htmlFor="minat-website">Website</label>
                <input
                  id="minat-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {/* Jenis Mitra */}
              <div className="space-y-1.5">
                <span className="text-xs font-semibold">Mengajukan Sebagai *</span>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Jenis mitra">
                  {mitraTypeOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={mitraType === opt.value}
                      onClick={() => setMitraType(opt.value)}
                      className={cn(
                        "rounded-xl border px-2 py-2 text-xs font-semibold transition-colors",
                        mitraType === opt.value
                          ? "border-primary bg-primary/5 text-primary"
                          : "border-input text-muted-foreground hover:bg-muted/40",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Nama Lengkap */}
              <div className="space-y-1.5">
                <Label htmlFor="minat-fullname" className="text-xs font-semibold">
                  Nama Lengkap *
                </Label>
                <Input
                  id="minat-fullname"
                  type="text"
                  required
                  maxLength={120}
                  placeholder="Nama Anda"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="rounded-xl text-xs"
                />
              </div>

              {mitraType !== "personal" && (
                <div className="space-y-1.5">
                  <Label htmlFor="minat-org" className="text-xs font-semibold">
                    Nama Perusahaan / Instansi / Komunitas *
                  </Label>
                  <Input
                    id="minat-org"
                    type="text"
                    required
                    maxLength={160}
                    placeholder="misal: PT Makmur Jaya / Komunitas Kopi"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    className="rounded-xl text-xs"
                  />
                </div>
              )}

              {/* Kontak HP & Email */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-xs font-semibold">
                    Nomor HP / WhatsApp Aktif *
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    placeholder="0812-3456-7890"
                    value={phone}
                    onChange={(e) => setPhone(formatIndonesianPhoneDisplay(e.target.value))}
                    required
                    className="rounded-xl text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="minat-email" className="text-xs font-semibold">
                    {emailRequired ? "Email Aktif *" : "Email (Opsional)"}
                  </Label>
                  <Input
                    id="minat-email"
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

              {/* Pilihan Cara Hubungi (Multi-Select) */}
              <ContactPreferencePicker value={preferredContacts} onChange={setPreferredContacts} />

              {/* Bentuk Kerja Sama */}
              <div className="space-y-1.5">
                <Label htmlFor="investmentType" className="text-xs font-semibold">
                  Bentuk Kerjasama yang Diinginkan *
                </Label>
                <select
                  id="investmentType"
                  value={investmentType}
                  onChange={(e) => setInvestmentType(e.target.value as typeof investmentType)}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium"
                >
                  <option value="modal_kerja">Penyertaan Modal Usaha</option>
                  <option value="pengadaan_alat">Bantuan Pembelian Alat & Mesin</option>
                  <option value="bagi_hasil">Skema Bagi Hasil Penjualan</option>
                  <option value="kemitraan_distribusi">Bantuan Pemasaran & Penjualan Luar Kota</option>
                  <option value="lainnya">Bentuk Kerjasama Lainnya</option>
                </select>
              </div>

              {/* Objek & Nominal */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="targetItem" className="text-xs font-semibold">
                    Rencana Bantuan / Alat
                  </Label>
                  <Input
                    id="targetItem"
                    type="text"
                    placeholder="misal: Mesin sangrai 5kg"
                    value={targetItem}
                    onChange={(e) => setTargetItem(e.target.value)}
                    className="rounded-xl text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nominal" className="text-xs font-semibold">
                    Perkiraan Dana (Rp) — Opsional
                  </Label>
                  <Input
                    id="nominal"
                    type="number"
                    placeholder="misal: 25000000"
                    value={nominal}
                    onChange={(e) => setNominal(e.target.value)}
                    className="rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Deskripsi */}
              <div className="space-y-1.5">
                <Label htmlFor="notes" className="text-xs font-semibold">
                  Rencana Kerjasama & Harapan Anda *
                </Label>
                <Textarea
                  id="notes"
                  rows={3}
                  placeholder="Tuliskan harapan Anda, pembagian yang diharapkan, atau pertanyaan untuk pengelola UMKM..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  required
                  className="rounded-xl text-xs"
                />
              </div>

              {/* Proposal Document (Optional) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="proposalFile" className="text-xs font-semibold">
                    Dokumen Pendukung / Proposal (Opsional)
                  </Label>
                  <span className="text-[10px] font-medium text-muted-foreground">
                    PDF atau Word (.docx), maks 20MB
                  </span>
                </div>

                {!proposalFile ? (
                  <div className="relative flex cursor-pointer items-center justify-center rounded-2xl border border-dashed border-border/80 bg-muted/20 p-4 transition-colors hover:bg-muted/40">
                    <input
                      ref={fileInputRef}
                      id="proposalFile"
                      type="file"
                      accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={handleFileChange}
                      className="absolute inset-0 cursor-pointer opacity-0"
                    />
                    <div className="flex flex-col items-center gap-1.5 text-center">
                      <FileUp className="size-5 text-primary" />
                      <p className="text-xs font-semibold text-foreground">
                        Pilih file dokumen proposal
                      </p>
                      <p className="text-[10px] text-muted-foreground">Format yang didukung: .pdf dan .docx</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/5 p-3">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText className="size-4 shrink-0 text-primary" />
                      <span className="truncate text-xs font-semibold text-foreground">
                        {proposalFile.name}
                      </span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        ({(proposalFile.size / (1024 * 1024)).toFixed(2)} MB)
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={removeFile}
                      className="size-7 text-muted-foreground hover:text-destructive"
                      title="Hapus file"
                    >
                      <X className="size-3.5" />
                    </Button>
                  </div>
                )}
              </div>

              <Button
                type="submit"
                variant="clay"
                size="default"
                disabled={isSubmitting}
                className="mt-2 w-full font-bold"
              >
                {isSubmitting ? "Mengirimkan Rencana..." : "Kirim Rencana Kerjasama"}
              </Button>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
