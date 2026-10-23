// Opções do Influencer IA. As tags e estilos batem com supabase/functions/_shared/influencer.ts
export const NICHES = ["Lifestyle", "Fitness", "Moda", "Tech", "Beauty", "Gaming", "Food", "Viagem", "Saúde", "Finanças", "Maternidade", "Negócios"];
export const GENDERS = ["Feminino", "Masculino", "Não-binário"];

export const SHOTS: { id: string; label: string }[] = [
  { id: "rosto", label: "Rosto" },
  { id: "corpo", label: "Corpo inteiro" },
  { id: "cenario", label: "Cenário" },
  { id: "produto", label: "Com produto" },
  { id: "lifestyle", label: "Lifestyle" },
];

export const PHOTO_STYLES: { id: string; label: string }[] = [
  { id: "natural", label: "Natural" },
  { id: "casual", label: "Casual" },
  { id: "profissional", label: "Profissional" },
  { id: "fitness", label: "Fitness" },
  { id: "glamour", label: "Glamour" },
];

// Ordem das fotos da sessão inicial (a primeira é o rosto, que vira referência das próximas)
export function initialShots(count: number, withProduct: boolean) {
  const order = ["rosto", "corpo", "lifestyle", "rosto", "cenario", withProduct ? "produto" : "lifestyle", "corpo", "rosto", "cenario", "lifestyle"];
  return order.slice(0, count);
}
