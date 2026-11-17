caps = [
 (0.2, 3.9, "Minerar oferta é chato pra c*****lho."),
 (4.0, 7.9, "Você fica pesquisando palavra-chave…"),
 (8.0, 10.9, "…e demora muito pra achar uma low ticket validada…"),
 (11.0, 12.9, "…que às vezes nem compensa modelar."),
 (13.0, 16.9, "E ainda tem que ficar checando se o anúncio parou ou não."),
 (17.0, 20.9, "Agora abre o Lança Radar."),
 (21.0, 24.9, "Toda segunda e quinta, as ofertas que estão subindo."),
 (25.0, 28.9, "Com os números de cada uma…"),
 (29.0, 31.9, "…e o porquê de estar escalando."),
 (32.0, 34.9, "E a IA te ajuda a modelar a sua versão."),
 (35.0, 36.9, "Poupa tempo de verdade."),
 (37.0, 39.9, "Testa 3 dias grátis. Link aqui embaixo."),
]
cap_html = "\n".join(
  f'<div id="cap{i}" class="clip cap" data-start="{s}" data-duration="{round(e-s,2)}" data-track-index="9"><span>{t}</span></div>'
  for i,(s,e,t) in enumerate(caps))
BOLT = "230,0 230,207 352,207 121,533 121,407 169,407 230,322 0,322"
html = f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920" />
<script src="assets/gsap.min.js"></script>
<style>
:root {{ --bg:#F5F5F7; --fg:#1D1D1F; --muted:#6E6E73; --line:#D2D2D7; --blue:#0071E3; --green:#1A9E4A; --orange:#C25E00; --red:#D70015; }}
* {{ margin:0; padding:0; box-sizing:border-box; }}
html,body {{ width:1080px; height:1920px; overflow:hidden; background:var(--bg); font-family:"Inter",sans-serif; color:var(--fg); }}
#root {{ position:relative; width:1080px; height:1920px; overflow:hidden; background:var(--bg); }}
.scene {{ position:absolute; inset:0; }}
.center {{ position:absolute; left:110px; right:150px; top:280px; height:690px; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }}
.h1 {{ font-size:104px; font-weight:700; letter-spacing:-0.035em; line-height:1.02; }}
.h2 {{ font-size:76px; font-weight:700; letter-spacing:-0.03em; line-height:1.06; }}
.h3 {{ font-size:58px; font-weight:700; letter-spacing:-0.02em; line-height:1.1; }}
.muted {{ color:var(--muted); }}
.blue {{ color:var(--blue); }}
.word {{ display:inline-block; }}
.panel {{ background:#fff; border-radius:44px; box-shadow:0 2px 6px rgba(0,0,0,.04), 0 30px 80px rgba(0,0,0,.08); }}
.search {{ width:800px; height:130px; border-radius:30px; background:#E8E8ED; display:flex; align-items:center; padding:0 44px; font-size:52px; color:var(--fg); gap:28px; }}
.caret {{ display:inline-block; width:4px; height:58px; background:var(--blue); margin-left:4px; vertical-align:middle; }}
.ad {{ width:420px; height:250px; position:absolute; padding:34px; }}
.ad .bar {{ height:22px; border-radius:11px; background:#E8E8ED; margin-top:18px; }}
.chip {{ display:inline-flex; align-items:center; gap:14px; border-radius:999px; padding:14px 30px; font-size:40px; font-weight:600; }}
.cap {{ position:absolute; left:100px; right:150px; top:1000px; height:150px; display:flex; align-items:center; justify-content:center; text-align:center; }}
.cap span {{ display:inline-block; background:rgba(29,29,31,.88); color:#fff; font-size:40px; font-weight:700; line-height:1.25; padding:18px 30px; border-radius:24px; max-width:830px; }}
.foot {{ position:absolute; left:100px; right:150px; top:955px; text-align:center; font-size:30px; color:var(--muted); }}
.listrow {{ font-size:60px; font-weight:700; color:#C7C7CC; padding:14px 0; }}
.toggle {{ width:200px; height:116px; border-radius:58px; background:#D2D2D7; position:relative; }}
.knob {{ position:absolute; top:8px; left:8px; width:100px; height:100px; border-radius:50%; background:#fff; box-shadow:0 4px 12px rgba(0,0,0,.2); }}
.skel {{ height:30px; border-radius:15px; background:#E8E8ED; }}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="40" data-width="1080" data-height="1920">

<!-- 1. Gancho -->
<div id="s1" class="clip scene" data-start="0" data-duration="4" data-track-index="0">
  <div class="center">
    <div id="s1a" class="h1">Minerar oferta</div>
    <div id="s1b" class="h1" style="margin-top:20px">é <span class="blue">chato</span><br/>pra c*****lho.</div>
  </div>
</div>

<!-- 2. Palavra-chave e horas -->
<div id="s2" class="clip scene" data-start="4" data-duration="7" data-track-index="0">
  <div class="center">
    <div id="s2t" class="h3 muted" style="margin-bottom:60px">Palavra-chave. Outra. Outra.</div>
    <div id="s2s" class="search panel" style="background:#fff"><svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="#6E6E73" stroke-width="2.4"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><span id="s2q"></span><span class="caret"></span></div>
    <div id="s2h" class="h1" style="margin-top:110px">Horas.</div>
    <svg id="s2clock" width="180" height="180" viewBox="0 0 100 100" style="margin-top:30px"><circle cx="50" cy="50" r="44" fill="none" stroke="#1D1D1F" stroke-width="6"/><line id="s2hand" x1="50" y1="50" x2="50" y2="16" stroke="#0071E3" stroke-width="6" stroke-linecap="round"/></svg>
  </div>
</div>

<!-- 3. Nem compensa -->
<div id="s3" class="clip scene" data-start="11" data-duration="2" data-track-index="0">
  <div class="center">
    <div id="s3c" class="panel" style="width:780px;padding:50px;text-align:left">
      <div class="skel" style="width:60%;height:40px"></div><div class="skel" style="width:85%;margin-top:28px"></div><div class="skel" style="width:70%;margin-top:20px"></div>
      <div id="s3stamp" class="chip" style="margin-top:44px;background:#E8E8ED;color:var(--muted)">não compensa</div>
    </div>
    <div id="s3t" class="h2" style="margin-top:70px">E às vezes nem<br/>compensa modelar.</div>
  </div>
</div>

<!-- 4. Ainda tá rodando? -->
<div id="s4" class="clip scene" data-start="13" data-duration="4" data-track-index="0">
  <div class="center">
    <div id="s4ad" class="panel" style="width:640px;height:420px;padding:48px;text-align:left;position:relative">
      <div style="font-size:34px;color:var(--muted)">Biblioteca de Anúncios</div>
      <div class="skel" style="width:80%;margin-top:30px;height:36px"></div><div class="skel" style="width:60%;margin-top:22px"></div>
      <div id="s4st" class="chip" style="position:absolute;left:48px;bottom:48px;background:#E8F7EE;color:var(--green)">● ativo</div>
    </div>
    <div id="s4t" class="h1" style="margin-top:90px">Ainda tá<br/>rodando<span id="s4q" class="blue">?</span></div>
  </div>
</div>

<!-- 5. Agora abre o Lança Radar -->
<div id="s5" class="clip scene" data-start="17" data-duration="4" data-track-index="0" style="background:#fff">
  <div class="center">
    <div id="s5a" class="h1" style="font-size:170px">Agora</div>
    <div id="s5row" style="display:flex;align-items:center;gap:34px;margin-top:70px">
      <div id="s5icon" style="width:150px;height:150px;border-radius:40px;background:linear-gradient(#3a3a3c,#000);display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 352 533" width="66" fill="#fff"><polygon points="{BOLT}"/></svg></div>
      <div id="s5b" class="h2" style="text-align:left">abre o<br/>Lança Radar.</div>
    </div>
  </div>
</div>

<!-- 6. As 3 da semana -->
<div id="s6" class="clip scene" data-start="21" data-duration="4" data-track-index="0">
  <div id="s6t" class="h3" style="position:absolute;left:110px;right:150px;top:280px;text-align:center">As que estão subindo,<br/><span class="blue">toda segunda e quinta.</span></div>
  <img id="s6c3" src="assets/pick3.png" style="position:absolute;left:330px;top:500px;width:460px;border-radius:30px;box-shadow:0 30px 80px rgba(0,0,0,.12)"/>
  <img id="s6c2" src="assets/pick2.png" style="position:absolute;left:300px;top:475px;width:490px;border-radius:30px;box-shadow:0 30px 80px rgba(0,0,0,.12)"/>
  <img id="s6c1" src="assets/pick1.png" style="position:absolute;left:270px;top:450px;width:520px;border-radius:30px;box-shadow:0 30px 80px rgba(0,0,0,.14)"/>
</div>

<!-- 7. 120 -> 230 -->
<div id="s7" class="clip scene" data-start="25" data-duration="4" data-track-index="0">
  <div style="position:absolute;left:110px;right:150px;top:270px;text-align:center">
    <div class="h3 muted" style="font-size:44px">Marcenaria +2.000 projetos</div>
    <div class="h1" style="font-size:116px;margin-top:6px"><span id="s7n" style="font-variant-numeric:tabular-nums">120</span> <span style="font-size:60px" class="muted">anúncios</span></div>
    <div id="s7d" class="chip" style="margin-top:10px;background:#E8F1FD;color:var(--blue)">120 → 230 em 8 dias</div>
  </div>
  <div class="panel" style="position:absolute;left:100px;right:140px;top:600px;height:340px;padding:30px">
    <svg width="760" height="290" viewBox="0 0 860 350">
      <g stroke="#E8E8ED" stroke-width="2"><line x1="0" y1="20" x2="860" y2="20"/><line x1="0" y1="120" x2="860" y2="120"/><line x1="0" y1="220" x2="860" y2="220"/><line x1="0" y1="320" x2="860" y2="320"/></g>
      <path id="s7line" d="M20,{320-94*1.2:.0f} L225,{320-110*1.2:.0f} L430,{320-190*1.2:.0f} L635,{320-120*1.2:.0f} L840,{320-230*1.2:.0f}" fill="none" stroke="#0071E3" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>
      <circle id="s7dot" cx="840" cy="{320-230*1.2:.0f}" r="16" fill="#0071E3"/>
      <g font-size="32" fill="#6E6E73" font-family="Inter"><text x="0" y="348">08/10</text><text x="200" y="348">11/10</text><text x="405" y="348">28/10</text><text x="610" y="348">08/11</text><text x="790" y="348">16/11</text></g>
    </svg>
  </div>
  <div id="s7f" class="foot">Anúncios ativos são sinal, não prova de venda.</div>
</div>

<!-- 8. Subindo / Esfriando / Saiu do ar -->
<div id="s8" class="clip scene" data-start="29" data-duration="3" data-track-index="0">
  <div style="position:absolute;left:110px;right:150px;top:280px">
    <div id="r1" class="listrow">• Subindo</div>
    <div id="r2" class="listrow">• Esfriando</div>
    <div id="r3" class="listrow">• Saiu do ar</div>
  </div>
  <div class="panel" style="position:absolute;left:110px;right:150px;top:610px;height:320px;padding:46px">
    <div style="font-size:34px;color:var(--muted)">Por que está aqui</div>
    <div id="w1" style="position:absolute;left:50px;right:50px;top:120px;font-size:46px;font-weight:600;line-height:1.3">+110 anúncios desde a leitura anterior <span class="chip" style="font-size:28px;padding:6px 18px;background:#FFF1E0;color:var(--orange)">hipótese</span></div>
    <div id="w2" style="position:absolute;left:50px;right:50px;top:120px;font-size:46px;font-weight:600;line-height:1.3">Perdeu mais de 20% dos anúncios</div>
    <div id="w3" style="position:absolute;left:50px;right:50px;top:120px;font-size:46px;font-weight:600;line-height:1.3">Não apareceu na última mineração</div>
  </div>
  <div class="foot">Anúncios ativos são sinal, não prova de venda.</div>
</div>

<!-- 9. A IA modela -->
<div id="s9" class="clip scene" data-start="32" data-duration="3" data-track-index="0">
  <div style="position:absolute;left:110px;right:150px;top:280px;display:flex;align-items:center;justify-content:center;gap:40px">
    <div class="toggle" id="s9tg"><div class="knob" id="s9k"></div></div>
    <div class="h3">Modelagem</div>
  </div>
  <div class="panel" style="position:absolute;left:110px;right:150px;top:440px;padding:44px">
    <div id="m1" style="font-size:40px;font-weight:700">Promessa</div><div class="skel" style="width:85%;margin-top:18px"></div>
    <div id="m2" style="font-size:40px;font-weight:700;margin-top:44px">Mecanismo</div><div class="skel" style="width:70%;margin-top:18px"></div>
    <div id="m3" style="font-size:40px;font-weight:700;margin-top:44px">Ângulos</div><div class="skel" style="width:78%;margin-top:18px"></div>
  </div>
  <div id="s9t" class="h2" style="position:absolute;left:110px;right:150px;top:870px;text-align:center;font-size:66px">A IA modela a sua versão.</div>
</div>

<!-- 10. Poupa tempo -->
<div id="s10" class="clip scene" data-start="35" data-duration="2" data-track-index="0" style="background:#fff">
  <div class="center"><div id="s10t" class="h1">Poupa tempo<br/><span class="blue">de verdade.</span></div></div>
</div>

<!-- 11. Fecho -->
<div id="s11" class="clip scene" data-start="37" data-duration="3" data-track-index="0" style="background:#0071E3;color:#fff">
  <div class="center">
    <div id="s11icon" style="width:190px;height:190px;border-radius:50px;background:#fff;display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 352 533" width="84" fill="#0071E3"><polygon points="{BOLT}"/></svg></div>
    <div id="s11a" class="h1" style="margin-top:50px">Lança Radar</div>
    <div id="s11b" style="margin-top:40px;font-size:52px;font-weight:600;opacity:.95">3 dias grátis · R$ 47/mês</div>
  </div>
</div>

{cap_html}

</div>
<script>
const tl = gsap.timeline({{ paused: true }});
const E = "power3.out";
// 1
tl.from("#s1a", {{ scale: 1.08, duration: .6, ease: E }}, 0)
  .from("#s1b", {{ y: 60, opacity: 0, duration: .5, ease: E }}, 1.6)
  .to("#s1b .blue", {{ rotation: -4, duration: .08, yoyo: true, repeat: 5 }}, 2.2)
  .to("#s1a, #s1b", {{ y: -80, opacity: 0, duration: .3, ease: "power2.in" }}, 3.65);
// 2 typing
const words = ["receita", "pack", "kit professora", "low ticket validado"];
const q = document.getElementById("s2q");
const st = {{ i: 0 }};
const seq = words.map(w => w);
let total = 0; const marks = [];
seq.forEach(w => {{ marks.push([total, w]); total += w.length * 2 + 6; }});
tl.from("#s2s", {{ scale: .9, opacity: 0, duration: .4, ease: E }}, 4.0)
  .from("#s2t", {{ opacity: 0, y: 30, duration: .4, ease: E }}, 4.1)
  .to(st, {{ i: total, duration: 3.6, ease: "none", onUpdate: () => {{
      let k = Math.floor(st.i), out = "";
      for (const [m, w] of marks) {{ if (k >= m) {{ const r = k - m; const L = w.length; out = r < L ? w.slice(0, r) : r < L + 6 ? w : w.slice(0, Math.max(0, 2 * L + 6 - r)); }} }}
      q.textContent = out; }} }}, 4.3)
  .from("#s2h", {{ scale: .6, opacity: 0, duration: .4, ease: "back.out(2)" }}, 8.0)
  .from("#s2clock", {{ opacity: 0, duration: .3 }}, 8.1)
  .to("#s2hand", {{ rotation: 1080, svgOrigin: "50 50", duration: 2.6, ease: "power1.in" }}, 8.2)
  .to("#s2 .center", {{ opacity: 0, duration: .25 }}, 10.7);
// 3
tl.from("#s3c", {{ y: 80, opacity: 0, duration: .4, ease: E }}, 11.0)
  .from("#s3stamp", {{ scale: 2, opacity: 0, duration: .3, ease: "back.out(2)" }}, 11.4)
  .from("#s3t", {{ y: 40, opacity: 0, duration: .4, ease: E }}, 11.5);
// 4
tl.from("#s4ad", {{ scale: .85, opacity: 0, duration: .35, ease: E }}, 13.0)
  .to("#s4ad", {{ scaleY: .06, duration: .18, yoyo: true, repeat: 5, ease: "power2.inOut" }}, 13.6)
  .from("#s4t", {{ y: 50, opacity: 0, duration: .4, ease: E }}, 14.2)
  .to("#s4q", {{ opacity: .2, duration: .25, yoyo: true, repeat: 7 }}, 14.7);
// 5
tl.from("#s5a", {{ scale: 1.4, opacity: 0, duration: .45, ease: E }}, 17.05)
  .from("#s5icon", {{ scale: 0, rotation: -20, duration: .5, ease: "back.out(1.8)" }}, 18.2)
  .from("#s5b", {{ x: 60, opacity: 0, duration: .45, ease: E }}, 18.5)
  .to("#s5icon", {{ scale: 9, opacity: 0, duration: .45, ease: "power2.in" }}, 20.55);
// 6
tl.from("#s6t", {{ y: 40, opacity: 0, duration: .4, ease: E }}, 21.0)
  .from("#s6c3", {{ y: 900, duration: .55, ease: E }}, 21.3)
  .from("#s6c2", {{ y: 900, duration: .55, ease: E }}, 21.55)
  .from("#s6c1", {{ y: 900, duration: .55, ease: E }}, 21.8)
  .to("#s6c3", {{ x: 160, rotation: 6, duration: .5, ease: E }}, 22.5)
  .to("#s6c2", {{ x: 80, rotation: 3, duration: .5, ease: E }}, 22.5);
// 7
const n = {{ v: 120 }}; const nEl = document.getElementById("s7n");
const line = document.getElementById("s7line"); const L7 = 1100;
line.style.strokeDasharray = L7; line.style.strokeDashoffset = L7;
tl.to(line, {{ strokeDashoffset: 0, duration: 2.2, ease: "power2.inOut" }}, 25.3)
  .from("#s7dot", {{ scale: 0, transformOrigin: "50% 50%", duration: .3, ease: "back.out(3)" }}, 27.4)
  .to(n, {{ v: 230, duration: 2.2, ease: "power2.inOut", onUpdate: () => {{ nEl.textContent = Math.round(n.v); }} }}, 25.3)
  .from("#s7d", {{ y: 20, opacity: 0, duration: .35, ease: E }}, 27.5)
  .from("#s7f", {{ opacity: 0, duration: .4 }}, 25.6);
// 8
const rows = ["#r1", "#r2", "#r3"], colors = ["#0071E3", "#C25E00", "#D70015"], ws = ["#w1", "#w2", "#w3"];
tl.set(["#w2", "#w3"], {{ opacity: 0 }}, 29.0);
rows.forEach((r, i) => {{
  const t = 29.1 + i * 0.95;
  tl.to(r, {{ color: colors[i], x: 20, duration: .25 }}, t);
  if (i > 0) tl.to(rows[i - 1], {{ color: "#C7C7CC", x: 0, duration: .25 }}, t).to(ws[i - 1], {{ opacity: 0, y: -20, duration: .2 }}, t).fromTo(ws[i], {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: .25 }}, t + .1);
  else tl.from(ws[0], {{ opacity: 0, y: 20, duration: .25 }}, t + .1);
}});
// 9
tl.to("#s9k", {{ x: 84, duration: .3, ease: "power2.out" }}, 32.4)
  .to("#s9tg", {{ backgroundColor: "#34C759", duration: .3 }}, 32.4)
  .from(["#m1", "#m2", "#m3"], {{ opacity: 0, x: -30, duration: .3, stagger: .25, ease: E }}, 32.8)
  .from("#s9t", {{ y: 40, opacity: 0, duration: .4, ease: E }}, 33.3);
// 10
tl.from("#s10t", {{ scale: .85, opacity: 0, duration: .45, ease: E }}, 35.05);
// 11
tl.from("#s11icon", {{ scale: 0, duration: .5, ease: "back.out(1.8)" }}, 37.1)
  .from("#s11a", {{ y: 40, opacity: 0, duration: .4, ease: E }}, 37.4)
  .from("#s11b", {{ y: 30, opacity: 0, duration: .4, ease: E }}, 37.7);
// legendas
document.querySelectorAll(".cap span").forEach((s, i) => {{
  const c = s.parentElement; const t0 = parseFloat(c.dataset.start);
  tl.from(s, {{ y: 24, opacity: 0, duration: .25, ease: E }}, t0);
}});
window.__timelines = window.__timelines || {{}};
window.__timelines["main"] = tl;
</script>
</body>
</html>
'''
open('index.html','w').write(html)
