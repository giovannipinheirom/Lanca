import type { InputImage } from "./types";

// Prepara uma imagem enviada pelo usuário para mandar à IA:
// reduz o tamanho (envio mais rápido) e converte para base64.
// PNG é mantido quando pode ter transparência (logo, produto recortado).
export async function fileToInputImage(file: File, maxSide = 1280, keepPng = false): Promise<InputImage> {
  if (!file.type.startsWith("image/")) throw new Error("Envie um arquivo de imagem (PNG, JPG ou WEBP)");
  if (file.size > 10 * 1024 * 1024) throw new Error("A imagem passa de 10 MB");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Não foi possível ler a imagem"));
      i.src = url;
    });
    const s = Math.min(1, maxSide / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * s);
    canvas.height = Math.round(img.height * s);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = keepPng && file.type === "image/png";
    const dataUrl = canvas.toDataURL(png ? "image/png" : "image/jpeg", 0.9);
    return { mime: png ? "image/png" : "image/jpeg", data: dataUrl.split(",")[1] };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const inputImageSrc = (im: InputImage) => `data:${im.mime};base64,${im.data}`;

// Imagem já salva (link do Storage ou data: URL) -> formato para mandar à IA
export async function urlToInputImage(url: string): Promise<InputImage> {
  const blob = await (await fetch(url)).blob();
  return fileToInputImage(new File([blob], "imagem", { type: blob.type || "image/jpeg" }), 1280, blob.type === "image/png");
}

// Baixa um arquivo (inclusive data: URL) com nome amigável
export async function downloadFile(url: string, name: string) {
  try {
    const blob = await (await fetch(url)).blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch {
    window.open(url, "_blank");
  }
}
