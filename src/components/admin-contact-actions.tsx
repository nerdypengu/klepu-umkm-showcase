import { Mail, MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { normalizeWaDigits, type ContactMethod } from "@/lib/contact-utils";

interface AdminContactActionsProps {
  phone: string;
  email?: string | null;
  preferredContacts?: ContactMethod[] | null;
  whatsappMessage: string;
  compact?: boolean;
  hidePhoneNumber?: boolean;
}

/**
 * Renders admin follow-up controls strictly matching the visitor's selected contact preferences:
 * - whatsapp: opens wa.me in a new tab
 * - email: opens mailto link when an email address is provided
 * - telepon: displays the phone number directly as plain text (or a compact preference tag when the number is already shown above)
 */
export function AdminContactActions({
  phone,
  email,
  preferredContacts,
  whatsappMessage,
  compact = false,
  hidePhoneNumber = false,
}: AdminContactActionsProps) {
  const methods: ContactMethod[] =
    preferredContacts && preferredContacts.length > 0 ? preferredContacts : ["whatsapp"];

  const showWa = methods.includes("whatsapp") && normalizeWaDigits(phone).length >= 8;
  const showEmail = methods.includes("email") && Boolean(email?.trim());
  const showPhone = methods.includes("telepon") && Boolean(phone?.trim());

  if (!showWa && !showEmail && !showPhone) return null;

  const btnHeight = compact ? "h-7 px-2.5 text-[11px]" : "h-8 text-xs";
  const iconSize = compact ? "size-3" : "size-3.5";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {showWa && (
        <Button
          asChild
          variant="default"
          size="sm"
          className={`${btnHeight} gap-1 rounded-xl bg-emerald-600 text-white shadow-sm hover:bg-emerald-700`}
        >
          <a
            href={`https://wa.me/${normalizeWaDigits(phone)}?text=${encodeURIComponent(whatsappMessage)}`}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle className={iconSize} /> WhatsApp
          </a>
        </Button>
      )}
      {showEmail && email && (
        <Button asChild variant="outline" size="sm" className={`${btnHeight} gap-1`}>
          <a href={`mailto:${email.trim()}`}>
            <Mail className={iconSize} /> Email
          </a>
        </Button>
      )}
      {showPhone && (
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 font-semibold text-foreground ${
            compact ? "h-7 px-2 text-[11px]" : "h-8 px-2.5 text-xs"
          }`}
        >
          <Phone className={`${iconSize} text-primary`} />
          {hidePhoneNumber ? "Prefer Telepon" : phone}
        </span>
      )}
    </div>
  );
}

