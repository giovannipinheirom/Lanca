import { toast } from "sonner";

// Texto que vai para a área de transferência: sem os ** do negrito
export function plainText(text: string) {
  return text.replace(/\*\*(.+?)\*\*/g, "$1");
}

export async function copyText(text: string, what = "Copy copiada") {
  try {
    await navigator.clipboard.writeText(plainText(text));
    toast.success(what);
  } catch {
    toast.error("Não foi possível copiar. Selecione o texto e copie manualmente.");
  }
}
