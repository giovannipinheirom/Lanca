// Leitura e montagem do HTML das páginas no navegador.
// DOMParser não executa scripts: é seguro para mexer em HTML de qualquer origem.

export interface SectionInfo {
  name: string;
  index: number;
}

export function parse(html: string) {
  return new DOMParser().parseFromString(html, "text/html");
}

export function serialize(doc: Document) {
  return `<!doctype html>\n${doc.documentElement.outerHTML}`;
}

const sectionEls = (doc: Document) => Array.from(doc.body.children).filter((el) => el.hasAttribute("data-section"));

export function sections(html: string): SectionInfo[] {
  return sectionEls(parse(html)).map((el, index) => ({ name: el.getAttribute("data-section") || `Seção ${index + 1}`, index }));
}

export function getCss(html: string) {
  return parse(html).head.querySelector("style")?.textContent ?? "";
}

// Aplica o CSS completo (substitui) ou adicional (soma ao final)
function applyCss(doc: Document, css: string, mode: "replace" | "append") {
  if (!css.trim()) return;
  let style = doc.head.querySelector("style");
  if (!style) {
    style = doc.createElement("style");
    doc.head.appendChild(style);
  }
  style.textContent = mode === "replace" ? css : `${style.textContent ?? ""}\n${css}`;
}

export function getBody(html: string) {
  return parse(html).body.innerHTML;
}

export function getSection(html: string, index: number) {
  return sectionEls(parse(html))[index]?.outerHTML ?? "";
}

export function replaceBody(html: string, body: string, css: string) {
  const doc = parse(html);
  doc.body.innerHTML = body;
  applyCss(doc, css, "replace");
  return serialize(doc);
}

export function replaceSection(html: string, index: number, section: string, css: string) {
  const doc = parse(html);
  const el = sectionEls(doc)[index];
  if (!el) return html;
  const tpl = doc.createElement("template");
  tpl.innerHTML = section.trim();
  el.replaceWith(...Array.from(tpl.content.childNodes));
  applyCss(doc, css, "replace");
  return serialize(doc);
}

// Nova seção depois da selecionada ou, sem seleção, antes do rodapé
export function insertSection(html: string, section: string, css: string, after: number | null) {
  const doc = parse(html);
  const els = sectionEls(doc);
  const tpl = doc.createElement("template");
  tpl.innerHTML = section.trim();
  const nodes = Array.from(tpl.content.childNodes);
  const footer = els.find((el) => /footer|rodap/i.test(el.getAttribute("data-section") ?? ""));
  if (after !== null && els[after]) els[after].after(...nodes);
  else if (footer) footer.before(...nodes);
  else doc.body.append(...nodes);
  applyCss(doc, css, "append");
  return serialize(doc);
}

export function moveSection(html: string, index: number, dir: -1 | 1) {
  const doc = parse(html);
  const els = sectionEls(doc);
  const el = els[index];
  const other = els[index + dir];
  if (!el || !other) return html;
  if (dir < 0) other.before(el);
  else other.after(el);
  return serialize(doc);
}

export function duplicateSection(html: string, index: number) {
  const doc = parse(html);
  const el = sectionEls(doc)[index];
  if (!el) return html;
  el.after(el.cloneNode(true));
  return serialize(doc);
}

export function removeSection(html: string, index: number) {
  const doc = parse(html);
  sectionEls(doc)[index]?.remove();
  return serialize(doc);
}

// HTML importado sem data-section: marca cada bloco do <body> para o editor listar as seções
export function ensureSections(html: string) {
  const doc = parse(html);
  const children = Array.from(doc.body.children).filter((el) => !["SCRIPT", "STYLE", "NOSCRIPT"].includes(el.tagName));
  if (children.some((el) => el.hasAttribute("data-section"))) return serialize(doc);
  children.forEach((el, i) => {
    const tag = el.tagName.toLowerCase();
    const name = tag === "header" || (i === 0 && tag !== "footer") ? "Hero" : tag === "footer" ? "Footer" : el.id ? el.id.replace(/[-_]/g, " ") : `Seção ${i + 1}`;
    el.setAttribute("data-section", name);
  });
  return serialize(doc);
}

export function setTitle(html: string, title: string) {
  const doc = parse(html);
  let t = doc.head.querySelector("title");
  if (!t) {
    t = doc.createElement("title");
    doc.head.appendChild(t);
  }
  t.textContent = title;
  return serialize(doc);
}

export function slugify(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

export function downloadHtml(name: string, html: string) {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slugify(name) || "pagina"}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "agora";
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "há 1 dia" : `há ${d} dias`;
}
