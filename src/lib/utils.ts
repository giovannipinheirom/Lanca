import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(cents: number | null | undefined) {
  return ((cents ?? 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Link de checkout com o e-mail e o nome do cliente já preenchidos (Hotmart, Kiwify e Ticto
// leem ?email= e ?name=). A venda chega pelo webhook com esse e-mail, então a compra cai na
// mesma conta. utm_medium diz de onde veio o clique (cadeado, loja, início).
export function checkoutLink(url: string, who: { email?: string; full_name?: string } | null, place: string) {
  try {
    const u = new URL(url);
    if (who?.email && !u.searchParams.has("email")) u.searchParams.set("email", who.email);
    if (u.hostname.endsWith("stripe.com") && who?.email && !u.searchParams.has("prefilled_email")) u.searchParams.set("prefilled_email", who.email);
    if (who?.full_name && !u.searchParams.has("name")) u.searchParams.set("name", who.full_name);
    if (!u.searchParams.has("utm_source")) {
      u.searchParams.set("utm_source", "app");
      u.searchParams.set("utm_medium", place);
    }
    return u.toString();
  } catch {
    return url;
  }
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] ?? "")).toUpperCase();
}

// Volta ao topo da área de conteúdo (é ela que rola no layout, não a janela)
export function scrollToTop() {
  const root = document.querySelector("[data-scroll-root]");
  if (root) root.scrollTo({ top: 0, behavior: "smooth" });
  else window.scrollTo({ top: 0, behavior: "smooth" });
}

export function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : "Algo deu errado. Tente de novo.";
}

// Converte um link do YouTube/Vimeo em endereço de incorporação
export function embedUrl(url: string) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return url;
}
