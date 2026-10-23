import { Clapperboard, Image as ImageIcon, Smartphone, Type, UserRound, type LucideIcon } from "lucide-react";

// Opções dos Vídeos. Os IDs batem com supabase/functions/_shared/videos.ts
export const MODES: { id: "texto" | "influencer" | "imagem" | "ugc" | "storyboard"; label: string; desc: string; icon: LucideIcon }[] = [
  { id: "texto", label: "Texto → Vídeo", desc: "Descreva a cena e a IA cria.", icon: Type },
  { id: "influencer", label: "Influencer IA", desc: "Use seu influencer salvo.", icon: UserRound },
  { id: "imagem", label: "Imagem → Vídeo", desc: "Anima uma foto.", icon: ImageIcon },
  { id: "ugc", label: "UGC", desc: "Estilo conteúdo de usuário, falando para a câmera.", icon: Smartphone },
  { id: "storyboard", label: "Storyboard", desc: "Vários clipes em sequência.", icon: Clapperboard },
];

export const STYLES: { id: string; label: string; desc: string }[] = [
  { id: "cinematografico", label: "Cinematográfico", desc: "Look de cinema, lentes anamórficas" },
  { id: "hiperrealista", label: "Hiper-realista", desc: "Como filmagem real de câmera" },
  { id: "ugc", label: "UGC/Vlog", desc: "Casual, mão livre, autêntico" },
  { id: "comercial", label: "Comercial", desc: "Produto destacado, luz de estúdio" },
  { id: "cyberpunk", label: "Cyberpunk", desc: "Neon, futuro, alto contraste" },
  { id: "sonhador", label: "Sonhador", desc: "Soft, etéreo, slow motion" },
  { id: "documentario", label: "Documentário", desc: "Observacional, naturalista" },
];

export const EMOTIONS: { id: string; label: string }[] = [
  { id: "neutro", label: "Neutro" }, { id: "animado", label: "Animado" }, { id: "serio", label: "Sério" }, { id: "sussurro", label: "Sussurro" },
  { id: "dramatico", label: "Dramático" }, { id: "alegre", label: "Alegre" }, { id: "triste", label: "Triste" },
];

export const VOICES: { id: string; name: string; desc: string }[] = [
  { id: "sarah", name: "Sarah", desc: "Feminina jovem · suave e acolhedora" },
  { id: "laura", name: "Laura", desc: "Feminina adulta · animada e expressiva" },
  { id: "alice", name: "Alice", desc: "Feminina adulta · confiante, tom profissional" },
  { id: "lily", name: "Lily", desc: "Feminina jovem · calma e delicada" },
  { id: "matilda", name: "Matilda", desc: "Feminina adulta · calorosa e amigável" },
  { id: "jessica", name: "Jessica", desc: "Feminina jovem · descontraída e divertida" },
  { id: "george", name: "George", desc: "Masculina adulta · grave e firme" },
  { id: "charlie", name: "Charlie", desc: "Masculina jovem · natural e descontraída" },
];

export const LANGUAGES = [{ id: "pt-BR", label: "Português (Brasil)" }, { id: "en", label: "Inglês" }, { id: "es", label: "Espanhol" }];

export const STEPS = ["Modo", "Conteúdo", "Estilo", "Formato", "Voz & Som", "Revisar"];
