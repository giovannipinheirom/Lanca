import {
  Building2, CalendarDays, Crown, FileText, Flag, Magnet, Mail, Megaphone, MessageCircle, Mic, Presentation, Rocket, Search, Share2, Swords,
  Target, Video, type LucideIcon,
} from "lucide-react";

// Opções do Robô de Copy. Os IDs batem com supabase/functions/_shared/copies.ts,
// onde ficam as instruções que a IA segue para cada um.

export interface Option {
  id: string;
  label: string;
  desc?: string;
}

export const COPY_TYPES: (Option & { icon: LucideIcon; media?: Option[] })[] = [
  {
    id: "anuncio", label: "Anúncio pago", desc: "Meta Ads, Google Ads, YouTube, TikTok", icon: Megaphone,
    media: [
      { id: "meta", label: "Meta Ads" }, { id: "google", label: "Google Ads" }, { id: "youtube", label: "YouTube" },
      { id: "tiktok", label: "TikTok Ads" }, { id: "linkedin", label: "LinkedIn Ads" },
    ],
  },
  { id: "vendas", label: "Página de vendas", desc: "Hero, dor, diagnóstico, mecanismo, oferta e CTA", icon: FileText },
  { id: "vsl", label: "VSL", desc: "Roteiro de vídeo de vendas com crença, mecanismo e oferta", icon: Video },
  { id: "captura", label: "Página de captura", desc: "Isca digital, lista de espera, inscrição, lead", icon: Target },
  { id: "email", label: "E-mail / sequência", desc: "Nutrição, lançamento, carrinho, boas-vindas, broadcast", icon: Mail },
  { id: "whatsapp", label: "WhatsApp / comunidade", desc: "Follow-up, grupo, broadcast, convite", icon: MessageCircle },
  {
    id: "post", label: "Post para redes sociais", desc: "Instagram, LinkedIn, X, Facebook", icon: Share2,
    media: [
      { id: "instagram", label: "Instagram" }, { id: "linkedin_post", label: "LinkedIn" }, { id: "x", label: "X" }, { id: "facebook", label: "Facebook" },
    ],
  },
  { id: "institucional", label: "Página institucional", desc: "Home, sobre, serviços, portfólio", icon: Building2 },
  { id: "webinario", label: "Webinário / evento", desc: "Página de inscrição, convite, lembrete", icon: CalendarDays },
];

export const TONES: Option[] = [
  { id: "persuasivo", label: "Persuasivo" },
  { id: "agressivo", label: "Direto e agressivo" },
  { id: "educativo", label: "Educativo" },
  { id: "storytelling", label: "Storytelling" },
  { id: "provocador", label: "Provocador" },
  { id: "empatico", label: "Empático" },
];

export const SIZES: Option[] = [
  { id: "curta", label: "Curta", desc: "Versão enxuta" },
  { id: "media", label: "Média", desc: "Equilibrada" },
  { id: "longa", label: "Longa", desc: "Completa" },
];

export const APPROACHES: (Option & { icon: LucideIcon })[] = [
  { id: "diagnostica", label: "Diagnóstica", desc: "Revela o problema real, quebra crenças e prepara o desejo", icon: Search },
  { id: "persuasiva", label: "Persuasiva", desc: "Conecta dor, desejo, mecanismo, prova e CTA para levar à ação", icon: Rocket },
];

export const COPYWRITERS: (Option & { name: string; tags: string[]; icon: LucideIcon })[] = [
  { id: "hormozi", label: "Hormozi", name: "Alex Hormozi", icon: Swords, tags: ["Value Stack", "Direto", "Lógica"], desc: "Lógica de valor brutal. Ofertas impossíveis de recusar, sem blá-blá." },
  { id: "halbert", label: "Halbert", name: "Gary Halbert", icon: Mic, tags: ["Storytelling", "Emocional", "Clássico"], desc: "O príncipe da copy. Stories que prendem, emoção e headlines lendárias." },
  { id: "ogilvy", label: "Ogilvy", name: "David Ogilvy", icon: Crown, tags: ["Autoridade", "Pesquisa", "Premium"], desc: "O pai da publicidade. Pesquisa profunda e autoridade: copy que educa e vende." },
  { id: "brunson", label: "Brunson", name: "Russell Brunson", icon: Presentation, tags: ["Funil", "Hero Journey", "Movimento"], desc: "Expert secrets, epiphany bridge e jornada do herói. Copy que constrói movimento." },
  { id: "kennedy", label: "Kennedy", name: "Dan Kennedy", icon: Target, tags: ["Resposta Direta", "Urgência", "Hard sell"], desc: "Sem piedade. Marketing de resposta direta puro que faz o avatar agir agora." },
  { id: "schwartz", label: "Schwartz", name: "Eugene Schwartz", icon: Search, tags: ["Consciência", "Desejo de massa", "Mecanismo"], desc: "Breakthrough Advertising. Fala com o nível de consciência exato do leitor." },
  { id: "sugarman", label: "Sugarman", name: "Joseph Sugarman", icon: Magnet, tags: ["Curiosidade", "Gatilhos", "Escorregador"], desc: "Gatilhos psicológicos e o escorregador: cada frase puxa a próxima." },
  { id: "br", label: "BR", name: "Escola brasileira", icon: Flag, tags: ["Lançamento", "Gatilhos mentais", "Coloquial"], desc: "Linguagem do mercado digital brasileiro: próxima, coloquial e sem soar traduzida." },
];

export const STEP_TITLES = ["O que você quer criar?", "Como você quer essa copy?", "Briefing", "Escolha o copywriter", "A Matriz", "Sua copy"];
