import { AlertTriangle, Banknote, KeyRound, Lock, MessageSquare, ReceiptText, Undo2, Unlock } from "lucide-react";
import type { ActivityKind } from "@/types";

export const EVENT_META: Record<ActivityKind, { icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; tone: string }> = {
  pickup: { icon: KeyRound, tone: "text-gold bg-gold/10" },
  return: { icon: Undo2, tone: "text-foreground/80 bg-line/[0.06]" },
  fine: { icon: ReceiptText, tone: "text-amber bg-amber/10" },
  payment: { icon: Banknote, tone: "text-teal bg-teal/10" },
  immobilise: { icon: Lock, tone: "text-crimson bg-crimson/10" },
  "re-enable": { icon: Unlock, tone: "text-teal bg-teal/10" },
  alert: { icon: AlertTriangle, tone: "text-crimson bg-crimson/10" },
  message: { icon: MessageSquare, tone: "text-gold bg-gold/10" },
};
