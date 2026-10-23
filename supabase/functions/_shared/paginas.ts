// Páginas (Fase 5): regras do HTML gerado e prompts de criação/edição.

export const PAGE_EDIT_COST = 3; // créditos por edição/seção com IA (criar a página usa o custo da ferramenta)

export const STYLES: Record<string, string> = {
  escuro: "Moderno escuro: fundo quase preto, cards com borda sutil, brilho/gradiente na cor principal, tipografia forte.",
  claro: "Clean claro: fundo branco/cinza muito claro, bastante respiro, sombras suaves, cor principal nos botões e destaques.",
  premium: "Premium: elegante, serifas nos títulos, tons sóbrios (preto, creme, dourado discreto), muito espaço em branco.",
  vibrante: "Vibrante: cores fortes e contrastantes, gradientes, botões grandes, energia de lançamento.",
  minimalista: "Minimalista: poucas cores, tipografia grande, linhas finas, layout em coluna central.",
};

const RULES = `REGRAS DO HTML (obrigatórias):
- Documento HTML5 completo e autossuficiente: <!doctype html>, <html lang="pt-BR">, <head> com <meta charset="utf-8">, <meta name="viewport" content="width=device-width, initial-scale=1">, <title> e UM único <style> com todo o CSS. Pode importar fontes do Google Fonts com <link>. NÃO use frameworks (nada de Tailwind/Bootstrap), NÃO use <script> e NÃO use imagens externas.
- CSS com variáveis no :root (--primary, --primary-contrast, --bg, --surface, --text, --muted, --radius, --font-title, --font-body) para facilitar trocar cores depois. Mobile first, responsivo (breakpoints em 640px e 1024px), container com max-width ~1120px.
- Cada bloco principal é um elemento filho direto do <body> com o atributo data-section="Nome" (nomes curtos em português, ex.: "Hero", "Dores", "Mecanismo", "Módulos", "Bônus", "Depoimentos", "Oferta", "Garantia", "FAQ", "Footer"). O primeiro é sempre data-section="Hero" e o último data-section="Footer". Nada fora dessas seções no <body>.
- Ilustrações: use só gradientes CSS, formas, SVG inline simples e emojis com moderação. Imagens apenas dos endereços fornecidos pelo cliente.
- FAQ com <details>/<summary>. Botões de compra com href do link de checkout fornecido; sem link, use href="#oferta" e coloque id="oferta" na seção da oferta.
- Texto em português do Brasil, copy de resposta direta, específica para o produto. NUNCA invente números, resultados ou depoimentos: se precisar de depoimentos, escreva blocos com texto de exemplo marcado "[Exemplo — troque por um depoimento real]". Preço, datas e garantia só se vierem no briefing; senão use [PREÇO], [DATA].
- Acessível: contraste bom, hierarquia de títulos (um <h1> no Hero), alt nas imagens, botões grandes no celular.
- Seja econômico: CSS enxuto e reaproveitável (classes utilitárias próprias, sem repetir regras), entre 7 e 10 seções.`;

export interface CreateBrief {
  name: string;
  about: string;
  copy: string;
  checkout_url: string;
  style: string;
  color: string;
}

export function cleanCreateBrief(raw: Record<string, unknown>): CreateBrief {
  const s = (k: string, max: number) => String(raw[k] ?? "").trim().slice(0, max);
  const url = s("checkout_url", 500);
  const color = s("color", 20);
  return {
    name: s("name", 120),
    about: s("about", 4000),
    copy: s("copy", 30000),
    checkout_url: /^https:\/\/[^\s"'<>]+$/.test(url) ? url : "",
    style: s("style", 30),
    color: /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : "",
  };
}

function briefLines(b: CreateBrief, assets: string[]) {
  return [
    `NOME DA PÁGINA: ${b.name || "(escolha um nome curto)"}`,
    `SOBRE O PRODUTO / OFERTA: ${b.about || "(use a copy abaixo)"}`,
    b.copy ? `COPY DO CLIENTE (use como base do texto, adaptando para as seções):\n${b.copy}` : "",
    b.checkout_url ? `LINK DE CHECKOUT (use nos botões de compra): ${b.checkout_url}` : "",
    STYLES[b.style] ? `ESTILO VISUAL: ${STYLES[b.style]}` : "",
    b.color ? `COR PRINCIPAL: ${b.color}` : "",
    assets.length ? `IMAGENS DO CLIENTE (use onde fizer sentido, com <img src="..." alt="...">):\n${assets.map((u, i) => `${i + 1}. ${u}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
}

const CREATE_SYSTEM = `Você é um designer e desenvolvedor front-end sênior especializado em landing pages de alta conversão para o mercado digital brasileiro ("Surreal Page Architect"). Você entrega páginas bonitas, modernas e prontas para publicar.

${RULES}

Responda SOMENTE com o documento HTML completo, começando em <!doctype html> e terminando em </html>. Nada antes nem depois (sem explicações, sem blocos de código).`;

export function createPrompt(mode: string, b: CreateBrief, assets: string[], extra: { templateHtml?: string; referenceHtml?: string; hasImage: boolean; prompt: string }) {
  const parts = [briefLines(b, assets)];
  if (extra.prompt) parts.push(`PEDIDO DO CLIENTE: ${extra.prompt}`);
  if (mode === "remix" && extra.templateHtml) {
    parts.push(`TEMPLATE BASE (mantenha o design: layout, cores, tipografia, espaçamentos e tipos de seção; troque TODO o conteúdo pelo produto do cliente; ajuste/adicione seções se a oferta pedir):\n${extra.templateHtml}`);
  }
  if (mode === "clone") {
    if (extra.hasImage) parts.push("REFERÊNCIA VISUAL: a imagem anexada é o print de uma página. Leia o design (estrutura das seções, cores, tipografia, estilo dos botões e cards, espaçamentos) e recrie esse visual com o conteúdo do cliente. Não copie textos nem marcas da referência.");
    if (extra.referenceHtml) parts.push(`REFERÊNCIA (HTML de uma página que o cliente quer usar como inspiração; leia a estrutura e o estilo, não copie textos nem marcas):\n${extra.referenceHtml}`);
  }
  if (mode === "zero") parts.push("Crie a página do zero com a melhor estrutura para essa oferta.");
  return { system: CREATE_SYSTEM, user: parts.join("\n\n") };
}

const EDIT_SYSTEM = `Você edita landing pages em HTML/CSS a pedido do cliente.

${RULES}

Você recebe o CSS da página (conteúdo do <style>) e um TRECHO do <body> (uma seção, ou o corpo inteiro). Aplique o pedido mudando só o necessário e mantenha os atributos data-section. Se o pedido envolver cores, tema ou espaçamento global, altere o CSS (de preferência as variáveis do :root).

Responda SOMENTE com HTML, sem explicações nem blocos de código: se o CSS mudou, comece com um <style> contendo o CSS COMPLETO atualizado; em seguida, o trecho editado no mesmo formato recebido.`;

export function editPrompt(css: string, html: string, instruction: string, scope: string) {
  return {
    system: EDIT_SYSTEM,
    user: `PEDIDO: ${instruction}\n\nESCOPO: ${scope === "section" ? "uma seção (devolva só essa seção, com o mesmo elemento raiz e o mesmo data-section)" : "o corpo inteiro da página (devolva todas as seções)"}\n\nCSS ATUAL:\n${css}\n\nTRECHO:\n${html}`,
  };
}

const SECTION_SYSTEM = `Você cria novas seções para landing pages já existentes, combinando com o estilo atual.

${RULES}

Você recebe o CSS da página e a lista de seções existentes. Crie UMA nova seção (um único elemento, ex.: <section data-section="Nome">) usando as classes e variáveis do CSS existente; se precisar de estilos novos, devolva só o CSS adicional (com classes novas e específicas).

Responda SOMENTE com HTML, sem explicações nem blocos de código: se precisar de CSS novo, comece com um <style> contendo só o CSS adicional; em seguida, a nova seção.`;

export function sectionPrompt(css: string, sections: string[], instruction: string, about: string) {
  return {
    system: SECTION_SYSTEM,
    user: `NOVA SEÇÃO: ${instruction}\n\nSEÇÕES QUE JÁ EXISTEM: ${sections.join(", ") || "(nenhuma)"}\n\nASSUNTO DA PÁGINA (para o texto): ${about || "(deduza pelo contexto)"}\n\nCSS ATUAL:\n${css}`,
  };
}

// Remove blocos de código ``` e texto fora do documento
export function cleanHtml(html: unknown) {
  const text = String(html ?? "").replace(/^```(?:html)?\s*|\s*```$/g, "").trim();
  const start = text.search(/<!doctype html|<html[\s>]/i);
  const end = text.toLowerCase().lastIndexOf("</html>");
  return start >= 0 && end > start ? text.slice(start, end + 7) : text;
}

export function titleOf(html: string) {
  return html.match(/<title>([^<]{1,120})<\/title>/i)?.[1].trim() ?? "";
}

// Resposta das edições: <style> opcional + trecho
export function splitStyle(raw: string) {
  const text = raw.replace(/^```(?:html)?\s*|\s*```$/g, "").trim();
  const m = text.match(/^<style[^>]*>([\s\S]*?)<\/style>\s*/i);
  return m ? { css: m[1].trim(), html: text.slice(m[0].length).trim() } : { css: "", html: text };
}

// Baixa o HTML de um link de referência com proteções (só https, sem IP/localhost, até 400 KB, sem scripts)
export async function fetchReferenceHtml(url: string): Promise<string> {
  let u: URL;
  try { u = new URL(url); } catch { throw new Error("BAD_REFERENCE_URL"); }
  const host = u.hostname.toLowerCase();
  if (u.protocol !== "https:" || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || /^[\d.]+$/.test(host) || host.includes(":")) {
    throw new Error("BAD_REFERENCE_URL");
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const r = await fetch(u.toString(), { signal: ctrl.signal, redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; HubIA-PageReference/1.0)" } });
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("text/html")) throw new Error("BAD_REFERENCE_URL");
    // Lê no máximo ~400 KB
    const reader = r.body!.getReader();
    const decoder = new TextDecoder();
    let text = "";
    while (text.length < 400_000) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
    await reader.cancel().catch(() => {});
    return text
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<svg[\s\S]*?<\/svg>/gi, "<svg/>")
      .replace(/\s{2,}/g, " ")
      .slice(0, 60000);
  } catch (e) {
    if (e instanceof Error && e.message === "BAD_REFERENCE_URL") throw e;
    throw new Error("BAD_REFERENCE_URL");
  } finally {
    clearTimeout(timer);
  }
}
