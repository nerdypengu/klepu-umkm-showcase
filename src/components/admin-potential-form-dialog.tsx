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
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { createUploadTargetServerFn } from "@/lib/upload.functions";
import type { AdminPotentialItem, AdminPotentialMutationInput } from "@/lib/admin.functions";
import { AlertCircle, ImagePlus, Lightbulb, Loader2, Plus, Save, Trash2, X } from "lucide-react";

interface AdminPotentialFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  potential: AdminPotentialItem | null;
  onSubmit: (data: AdminPotentialMutationInput) => Promise<void>;
  isSaving: boolean;
}

export function AdminPotentialFormDialog({
  isOpen,
  onClose,
  potential,
  onSubmit,
  isSaving,
}: AdminPotentialFormDialogProps) {
  const isEditing = Boolean(potential?.id);

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [imageUrl, setImageUrl] = React.useState<string | null>(null);
  const [ideas, setIdeas] = React.useState<string[]>([""]);
  const [sortOrder, setSortOrder] = React.useState("0");
  const [isActive, setIsActive] = React.useState(true);
  const [isUploading, setIsUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (potential) {
      setTitle(potential.title || "");
      setDescription(potential.description || "");
      setImageUrl(potential.imageUrl || null);
      setIdeas(potential.ideas && potential.ideas.length > 0 ? potential.ideas : [""]);
      setSortOrder(String(potential.sortOrder ?? 0));
      setIsActive(potential.isActive ?? true);
    } else {
      setTitle("");
      setDescription("");
      setImageUrl(null);
      setIdeas([""]);
      setSortOrder("0");
      setIsActive(true);
    }
  }, [isOpen, potential]);

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsUploading(true);
    try {
      const targetRes = await createUploadTargetServerFn({
        data: {
          kind: "umkm-media",
          contentType: file.type,
          size: file.size,
          prefix: "peluang",
        },
      });
      if (!targetRes.success || !targetRes.target) {
        toast.error(targetRes.error || "Gagal menyiapkan unggahan foto.");
        return;
      }

      const { error: uploadErr } = await supabase.storage
        .from(targetRes.target.bucket)
        .uploadToSignedUrl(targetRes.target.path, targetRes.target.uploadToken, file);

      if (uploadErr) {
        toast.error(`Gagal mengunggah foto: ${uploadErr.message}`);
        return;
      }

      setImageUrl(targetRes.target.publicUrl);
      toast.success("Foto peluang berhasil diunggah.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Terjadi kesalahan saat mengunggah foto.");
    } finally {
      setIsUploading(false);
    }
  };

  const updateIdea = (idx: number, val: string) =>
    setIdeas((prev) => prev.map((item, i) => (i === idx ? val : item)));

  const addIdea = () => setIdeas((prev) => [...prev, ""]);

  const removeIdea = (idx: number) =>
    setIdeas((prev) => (prev.length <= 1 ? [""] : prev.filter((_, i) => i !== idx)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 2) {
      setError("Judul peluang wajib diisi (minimal 2 karakter).");
      return;
    }
    if (description.trim().length < 5) {
      setError("Penjelasan singkat peluang wajib diisi.");
      return;
    }

    const cleanedIdeas = ideas.map((i) => i.trim()).filter(Boolean);
    const parsedOrder = Number.parseInt(sortOrder, 10);

    await onSubmit({
      id: potential?.id ?? null,
      slug: potential?.slug ?? null,
      title: title.trim(),
      description: description.trim(),
      imageUrl: imageUrl || null,
      ideas: cleanedIdeas,
      sortOrder: Number.isFinite(parsedOrder) ? parsedOrder : 0,
      isActive,
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto rounded-3xl p-6">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700">
              <Lightbulb className="size-5" />
            </div>
            <div>
              <DialogTitle className="font-display text-lg font-bold">
                {isEditing ? "Edit Peluang Usaha Baru" : "Tambah Peluang Usaha Baru"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Kelola daftar peluang usaha desa yang ditampilkan pada bagian &ldquo;Peluang UMKM Baru&rdquo; di halaman depan website.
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
            <Label htmlFor="pot-title" className="text-xs font-semibold">
              Judul Peluang Usaha *
            </Label>
            <Input
              id="pot-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Peternakan Lebah Madu & Olahan Hutan"
              className="rounded-xl text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pot-desc" className="text-xs font-semibold">
              Ringkasan Potensi Desa *
            </Label>
            <Textarea
              id="pot-desc"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ceritakan potensi bahan baku, kondisi lahan, atau keunggulan peluang usaha ini di Desa Klepu..."
              className="rounded-xl text-xs"
            />
          </div>

          <div className="space-y-2 rounded-2xl border border-border bg-muted/20 p-3.5">
            <Label className="text-xs font-semibold">Foto Ilustrasi Peluang</Label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleUploadPhoto}
              className="hidden"
            />
            {imageUrl ? (
              <div className="space-y-2.5">
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-muted">
                  <img src={imageUrl} alt={title || "Foto peluang"} className="h-full w-full object-cover" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="gap-1.5 text-xs"
                  >
                    {isUploading ? <Loader2 className="size-3.5 animate-spin" /> : <ImagePlus className="size-3.5" />}
                    Ganti Foto
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setImageUrl(null)}
                    disabled={isUploading}
                    className="gap-1.5 text-xs text-destructive hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" /> Hapus Foto
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/70 px-4 py-6 text-center">
                <p className="text-xs text-muted-foreground">
                  Belum ada foto. Unggah foto agar kartu peluang di halaman depan terlihat menarik.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="mt-3 gap-1.5 text-xs font-semibold"
                >
                  {isUploading ? <Loader2 className="size-3.5 animate-spin" /> : <ImagePlus className="size-3.5" />}
                  {isUploading ? "Mengunggah..." : "Unggah Foto Peluang"}
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-2xl border border-border bg-muted/20 p-3.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Contoh Ide Usaha / Produk Turunan</Label>
              <Button type="button" variant="ghost" size="sm" onClick={addIdea} className="h-7 gap-1 px-2 text-xs text-primary">
                <Plus className="size-3.5" /> Tambah Ide
              </Button>
            </div>
            <div className="space-y-2">
              {ideas.map((idea, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    value={idea}
                    onChange={(e) => updateIdea(idx, e.target.value)}
                    placeholder={`Ide ${idx + 1}: misal Madu Kemasan Botol Kaca 250ml`}
                    className="rounded-xl text-xs"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeIdea(idx)}
                    className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label="Hapus ide"
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 sm:items-center">
            <div className="space-y-1.5">
              <Label htmlFor="pot-order" className="text-xs font-semibold">
                Urutan Tampil di Website
              </Label>
              <Input
                id="pot-order"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="rounded-xl text-xs"
              />
              <p className="text-[11px] text-muted-foreground">Angka lebih kecil tampil lebih awal.</p>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
              <div>
                <p className="text-xs font-bold text-foreground">Tampilkan di Website</p>
                <p className="text-[11px] text-muted-foreground">
                  {isActive ? "Sedang tampil untuk pengunjung" : "Disembunyikan sementara"}
                </p>
              </div>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSaving || isUploading}>
              Batal
            </Button>
            <Button type="submit" variant="clay" disabled={isSaving || isUploading} className="gap-2 font-bold">
              <Save className="size-4" />
              {isSaving ? "Menyimpan..." : isEditing ? "Simpan Perubahan" : "Simpan Peluang Baru"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

