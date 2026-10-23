// Script injetado na prévia do editor (iframe com sandbox="allow-scripts", sem acesso ao app).
// Destaca seções ao passar o mouse, seleciona com clique, edita textos com duplo clique
// e devolve o HTML limpo ao app por postMessage.
const SCRIPT = `(function () {
  var P = window.parent;
  var css = document.createElement("style");
  css.id = "__hubia_editor_style";
  css.textContent = ".__hubia-hover{outline:2px dashed rgba(109,94,252,.65)!important;outline-offset:-2px}" +
    ".__hubia-sel{outline:3px solid #6d5efc!important;outline-offset:-3px}" +
    "[contenteditable=true]{outline:2px solid #f59e0b!important;outline-offset:2px;cursor:text}";
  document.head.appendChild(css);
  function secs() { return Array.prototype.filter.call(document.body.children, function (e) { return e.hasAttribute("data-section"); }); }
  function post(msg) { msg.__hubia = 1; P.postMessage(msg, "*"); }
  function select(i) {
    document.querySelectorAll(".__hubia-sel").forEach(function (x) { x.classList.remove("__hubia-sel"); });
    var s = secs()[i];
    if (s) s.classList.add("__hubia-sel");
  }
  function clean() {
    var c = document.documentElement.cloneNode(true);
    ["#__hubia_editor_style", "#__hubia_editor_script"].forEach(function (q) { var n = c.querySelector(q); if (n) n.remove(); });
    c.querySelectorAll(".__hubia-hover,.__hubia-sel").forEach(function (x) {
      x.classList.remove("__hubia-hover", "__hubia-sel");
      if (!x.getAttribute("class")) x.removeAttribute("class");
    });
    c.querySelectorAll("[contenteditable]").forEach(function (x) { x.removeAttribute("contenteditable"); });
    return "<!doctype html>\\n" + c.outerHTML;
  }
  document.addEventListener("mouseover", function (e) {
    document.querySelectorAll(".__hubia-hover").forEach(function (x) { x.classList.remove("__hubia-hover"); });
    var s = e.target.closest && e.target.closest("body > [data-section]");
    if (s) s.classList.add("__hubia-hover");
  });
  document.addEventListener("click", function (e) {
    if (e.target.closest("a,button,summary") && !e.target.isContentEditable) e.preventDefault();
    var s = e.target.closest("body > [data-section]");
    if (s) { var i = secs().indexOf(s); select(i); post({ type: "select", index: i }); }
  }, true);
  document.addEventListener("dblclick", function (e) {
    var t = e.target.closest("h1,h2,h3,h4,h5,h6,p,li,a,button,span,small,strong,em,b,i,summary,blockquote,td,th,label,figcaption,dt,dd");
    if (!t) return;
    e.preventDefault();
    t.setAttribute("contenteditable", "true");
    t.focus();
    t.addEventListener("blur", function () { t.removeAttribute("contenteditable"); post({ type: "html", html: clean() }); }, { once: true });
  });
  document.addEventListener("keydown", function (e) {
    var a = document.activeElement;
    if (a && a.isContentEditable && (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey))) { e.preventDefault(); a.blur(); }
  });
  var timer;
  window.addEventListener("scroll", function () { clearTimeout(timer); timer = setTimeout(function () { post({ type: "scroll", y: window.scrollY }); }, 150); });
  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || !d.__hubia) return;
    if (d.type === "select") { select(d.index); var s = secs()[d.index]; if (s) s.scrollIntoView({ behavior: "smooth", block: "start" }); }
    if (d.type === "scroll") window.scrollTo(0, d.y);
  });
  post({ type: "ready" });
})();`;

export function withEditor(html: string) {
  const tag = `<script id="__hubia_editor_script">${SCRIPT}</script>`;
  return /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => `${tag}</body>`) : html + tag;
}
