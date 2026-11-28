import { Check, Mail, MessageCircle, Phone } from "lucide-react";
import { CONTACT_METHOD_OPTIONS, type ContactMethod } from "@/lib/contact-utils";
import { cn } from "@/lib/utils";

const ICONS: Record<ContactMethod, typeof MessageCircle> = {
  whatsapp: MessageCircle,
  telepon: Phone,
  email: Mail,
};

export function ContactPreferencePicker({
  value,
  onChange,
  label = "Cara Hubungi Pilihan (Bisa pilih lebih dari satu) *",
}: {
  value: ContactMethod[];
  onChange: (next: ContactMethod[]) => void;
  label?: string;
}) {
  const toggle = (method: ContactMethod) => {
    const exists = value.includes(method);
    if (exists) {
      if (value.length === 1) return; // Keep at least one selected
      onChange(value.filter((item) => item !== method));
    } else {
      onChange([...value, method]);
    }
  };

  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-semibold">{label}</span>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Pilihan cara komunikasi">
        {CONTACT_METHOD_OPTIONS.map((opt) => {
          const selected = value.includes(opt.value);
          const Icon = ICONS[opt.value];
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(opt.value)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors",
                selected
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-input text-muted-foreground hover:bg-muted/40",
              )}
            >
              <Icon className="size-3.5 shrink-0" />
              <span>{opt.label}</span>
              {selected && <Check className="size-3 shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

