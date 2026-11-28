import { Mail, MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { normalizeWaDigits, type ContactMethod } from "@/lib/contact-utils";

interface AdminContactActionsProps {
  phone: string;
  email?: string | null;
  preferredContacts?: ContactMethod[] | null;
  whatsappMessage: string;
}

/**
 * Renders admin follow-up controls strictly matching the visitor's selected contact preferences:
 * - whatsapp: opens wa.me in a new tab
 * - email: opens mailto link when an email address is provided
 * - telepon: displays the phone number directly as plain text (no tel: link)
 */
export function AdminContactActions({
  phone,
  email,
  preferredContacts,
  whatsappMessage,
}: AdminContactActionsProps) {
  const methods: ContactMethod[] =
    preferredContacts && preferredContacts.length > 0 ? preferredContacts : ["whatsapp"];

  const showWa = methods.includes("whatsapp") && normalizeWaDigits(phone).length >= 8;
  const showEmail = methods.includes("email") && Boolean(email?.trim());
  const showPhone = methods.includes("telepon") && Boolean(phone?.trim());

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {showWa && (
        <Button asChild variant="clay" size="sm" className="h-8 gap-1 text-xs">
          <a
            href={`https://wa.me/${normalizeWaDigits(phone)}?text=${encodeURIComponent(whatsappMessage)}`}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle className="size-3.5" /> WhatsApp
          </a>
        </Button>
      )}
      {showEmail && email && (
        <Button asChild variant="outline" size="sm" className="h-8 gap-1 text-xs">
          <a href={`mailto:${email.trim()}`}>
            <Mail className="size-3.5" /> Email
          </a>
        </Button>
      )}
      {showPhone && (
        <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 text-xs font-semibold text-foreground">
          <Phone className="size-3.5 text-primary" /> {phone}
        </span>
      )}
    </div>
  );
}

