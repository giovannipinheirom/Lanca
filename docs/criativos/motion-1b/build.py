import re, html as H
BOLT = "230,0 230,207 352,207 121,533 121,407 169,407 230,322 0,322"
_wid = [0]
def W(text, cls=""):
    """Divide em palavras (spans .w) para entrar palavra por palavra; mantém <br/> e trechos marcados com [azul]."""
    out = []
    for part in re.split(r"(<br/>)", text):
        if part == "<br/>": out.append(part); continue
        for tok in re.findall(r"\[[^\]]+\]|\S+", part):
            blue = tok.startswith("[")
            for w in (tok[1:-1].split() if blue else [tok]):
                _wid[0] += 1
                out.append(f'<span class="w{" blue" if blue else ""}">{w}</span> ')
    return "".join(out)

def skel_card(i, x, y, rot):
    return f'<div id="fall{i}" class="panel fall" style="left:{x}px;top:{y}px;transform:rotate({rot}deg)"><div class="skel" style="width:70%;height:24px"></div><div class="skel" style="width:90%;margin-top:16px"></div><div class="skel" style="width:55%;margin-top:12px"></div></div>'
falls = "".join(skel_card(i, x, -420, r) for i,(x,r) in enumerate([(120,-8),(560,6),(330,-3),(700,10),(60,4),(450,-9)]))

page = f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920" />
<script src="assets/gsap.min.js"></script>
<style>
:root {{ --bg:#F5F5F7; --fg:#1D1D1F; --muted:#6E6E73; --blue:#0071E3; --green:#1A9E4A; --orange:#C25E00; --red:#D70015; }}
* {{ margin:0; padding:0; box-sizing:border-box; }}
html,body {{ width:1080px; height:1920px; overflow:hidden; background:var(--bg); font-family:"Inter",sans-serif; color:var(--fg); }}
#root {{ position:relative; width:1080px; height:1920px; overflow:hidden; background:var(--bg); }}
.scene {{ position:absolute; inset:0; }}
.stage {{ position:absolute; left:110px; right:150px; top:300px; height:900px; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }}
.h1 {{ font-size:112px; font-weight:700; letter-spacing:-0.04em; line-height:1.0; }}
.h2 {{ font-size:80px; font-weight:700; letter-spacing:-0.035em; line-height:1.05; }}
.h3 {{ font-size:56px; font-weight:700; letter-spacing:-0.025em; line-height:1.12; }}
.w {{ display:inline-block; }}
.blue {{ color:var(--blue); }}
.muted {{ color:var(--muted); }}
.panel {{ background:#fff; border-radius:44px; box-shadow:0 2px 6px rgba(0,0,0,.04), 0 30px 80px rgba(0,0,0,.09); }}
.search {{ width:800px; height:128px; border-radius:30px; display:flex; align-items:center; padding:0 44px; font-size:52px; gap:26px; }}
.caret {{ display:inline-block; width:4px; height:58px; background:var(--blue); }}
.fall {{ position:absolute; width:300px; padding:30px; border-radius:30px; }}
.skel {{ height:28px; border-radius:14px; background:#E8E8ED; }}
.chip {{ display:inline-flex; align-items:center; gap:14px; border-radius:999px; padding:14px 30px; font-size:40px; font-weight:600; }}
.listrow {{ font-size:62px; font-weight:700; color:#C7C7CC; padding:12px 0; }}
.toggle {{ width:200px; height:116px; border-radius:58px; background:#D2D2D7; position:relative; }}
.knob {{ position:absolute; top:8px; left:8px; width:100px; height:100px; border-radius:50%; background:#fff; box-shadow:0 4px 12px rgba(0,0,0,.2); }}
.foot {{ position:absolute; left:110px; right:150px; top:1150px; text-align:center; font-size:30px; color:var(--muted); }}
.blob {{ position:absolute; border-radius:50%; filter:blur(120px); }}
.ground {{ position:absolute; inset:0; }}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="40" data-width="1080" data-height="1920" data-motion-blur="on">

<!-- Fundo vivo: manchas suaves que andam o filme inteiro -->
<div id="bg" class="clip" data-start="0" data-duration="40" data-track-index="5" style="position:absolute;inset:0;z-index:0" data-motion-blur="off">
  <div id="blobA" class="blob" style="width:900px;height:900px;left:-300px;top:200px;background:rgba(0,113,227,.16)"></div>
  <div id="blobB" class="blob" style="width:800px;height:800px;left:500px;top:1100px;background:rgba(120,170,255,.18)"></div>
</div>

<!-- 1 -->
<div id="s1" class="clip scene" data-start="0" data-duration="4.3" data-track-index="0" style="z-index:2">
  <div class="stage" id="s1w">
    <div class="h1">{W("Minerar oferta")}</div>
    <div class="h1" style="margin-top:22px">{W("é")} <span id="chato" class="w blue">chato</span><br/>{W("pra c*****lho.")}</div>
  </div>
</div>

<!-- 2 -->
<div id="s2" class="clip scene" data-start="3.9" data-duration="7.4" data-track-index="1" style="z-index:2">
  {falls}
  <div class="stage" id="s2w">
    <div id="s2t" class="h3 muted" style="margin-bottom:56px">{W("Palavra-chave. Outra. Outra.")}</div>
    <div id="s2s" class="search panel"><svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="#6E6E73" stroke-width="2.4"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><span id="s2q"></span><span id="caret" class="caret"></span></div>
    <div id="s2h" style="margin-top:110px;display:flex;align-items:center;gap:40px">
      <svg id="s2clock" width="150" height="150" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#fff" stroke="#1D1D1F" stroke-width="6"/><line id="s2hand" x1="50" y1="50" x2="50" y2="16" stroke="#0071E3" stroke-width="6" stroke-linecap="round"/><line id="s2hand2" x1="50" y1="50" x2="72" y2="50" stroke="#1D1D1F" stroke-width="6" stroke-linecap="round"/></svg>
      <div class="h1">{W("Horas.")}</div>
    </div>
  </div>
</div>

<!-- 3 -->
<div id="s3" class="clip scene" data-start="10.9" data-duration="2.4" data-track-index="0" style="z-index:2">
  <div class="stage" id="s3w">
    <div id="s3c" class="panel" style="width:760px;padding:50px;text-align:left">
      <div class="skel" style="width:60%;height:40px"></div><div class="skel" style="width:85%;margin-top:28px"></div><div class="skel" style="width:70%;margin-top:20px"></div>
      <div id="s3stamp" class="chip" style="margin-top:44px;background:#1D1D1F;color:#fff">não compensa</div>
    </div>
    <div class="h2" style="margin-top:70px">{W("E às vezes nem<br/>[compensa] modelar.")}</div>
  </div>
</div>

<!-- 4 -->
<div id="s4" class="clip scene" data-start="13.0" data-duration="4.3" data-track-index="1" style="z-index:2">
  <div class="stage" id="s4w">
    <div id="s4ad" class="panel" style="width:640px;height:400px;padding:48px;text-align:left;position:relative">
      <div style="font-size:34px;color:var(--muted)">Biblioteca de Anúncios</div>
      <div class="skel" style="width:80%;margin-top:30px;height:36px"></div><div class="skel" style="width:60%;margin-top:22px"></div>
      <div id="s4on" class="chip" style="position:absolute;left:48px;bottom:48px;background:#E8F7EE;color:var(--green)">● ativo</div>
      <div id="s4off" class="chip" style="position:absolute;left:48px;bottom:48px;background:#FDECEE;color:var(--red);opacity:0">● parou?</div>
    </div>
    <div class="h1" style="margin-top:90px">{W("Ainda tá<br/>")}<span class="w">rodando<span class="blue">?</span></span></div>
  </div>
</div>

<!-- 5 -->
<div id="s5" class="clip scene" data-start="16.9" data-duration="4.4" data-track-index="0" style="z-index:3">
  <div id="s5g" class="ground" style="background:#fff"></div>
  <div class="stage" id="s5w">
    <div id="s5a" class="h1" style="font-size:180px">{W("Agora")}</div>
    <div style="display:flex;align-items:center;gap:34px;margin-top:70px">
      <div id="s5icon" style="width:150px;height:150px;border-radius:40px;background:linear-gradient(#3a3a3c,#000);display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 352 533" width="66" fill="#fff"><polygon points="{BOLT}"/></svg></div>
      <div class="h2" style="text-align:left">{W("abre o<br/>[Lança Radar.]")}</div>
    </div>
  </div>
</div>

<!-- 6 -->
<div id="s6" class="clip scene" data-start="20.8" data-duration="4.5" data-track-index="1" style="z-index:4">
  <div id="s6t" class="h3" style="position:absolute;left:110px;right:150px;top:300px;text-align:center">{W("As que estão subindo,<br/>[toda segunda e quinta.]")}</div>
  <img id="s6c3" src="assets/pick3.png" style="position:absolute;left:330px;top:540px;width:460px;border-radius:30px;box-shadow:0 30px 80px rgba(0,0,0,.12)"/>
  <img id="s6c2" src="assets/pick2.png" style="position:absolute;left:300px;top:515px;width:490px;border-radius:30px;box-shadow:0 30px 80px rgba(0,0,0,.12)"/>
  <img id="s6c1" src="assets/pick1.png" style="position:absolute;left:270px;top:490px;width:520px;border-radius:30px;box-shadow:0 30px 80px rgba(0,0,0,.16)"/>
</div>

<!-- 7 -->
<div id="s7" class="clip scene" data-start="24.9" data-duration="4.4" data-track-index="0" style="z-index:3">
  <div id="s7w" style="position:absolute;inset:0">
    <div style="position:absolute;left:110px;right:150px;top:300px;text-align:center">
      <div class="h3 muted" style="font-size:44px">{W("Marcenaria +2.000 projetos")}</div>
      <div class="h1" style="font-size:150px;margin-top:6px"><span id="s7n" style="font-variant-numeric:tabular-nums">120</span> <span class="muted" style="font-size:58px">anúncios</span></div>
      <div id="s7d" class="chip" style="margin-top:12px;background:#E8F1FD;color:var(--blue)">120 → 230 em 8 dias</div>
    </div>
    <div class="panel" style="position:absolute;left:100px;right:140px;top:690px;height:430px;padding:40px">
      <svg width="760" height="350" viewBox="0 0 860 380">
        <defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0071E3" stop-opacity=".22"/><stop offset="1" stop-color="#0071E3" stop-opacity="0"/></linearGradient></defs>
        <g stroke="#EDEDF0" stroke-width="2"><line x1="0" y1="20" x2="860" y2="20"/><line x1="0" y1="120" x2="860" y2="120"/><line x1="0" y1="220" x2="860" y2="220"/><line x1="0" y1="320" x2="860" y2="320"/></g>
        <path id="s7area" d="M20,207 L225,188 L430,92 L635,176 L840,44 L840,320 L20,320 Z" fill="url(#fill)"/>
        <path id="s7line" d="M20,207 L225,188 L430,92 L635,176 L840,44" fill="none" stroke="#0071E3" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>
        <circle id="s7dot" cx="840" cy="44" r="18" fill="#0071E3"/>
        <g font-size="32" fill="#6E6E73" font-family="Inter"><text x="0" y="372">08/10</text><text x="195" y="372">11/10</text><text x="400" y="372">28/10</text><text x="605" y="372">08/11</text><text x="770" y="372">16/11</text></g>
      </svg>
    </div>
    <div id="s7f" class="foot">Anúncios ativos são sinal, não prova de venda.</div>
  </div>
</div>

<!-- 8 -->
<div id="s8" class="clip scene" data-start="28.9" data-duration="3.4" data-track-index="1" style="z-index:4">
  <div id="s8w" style="position:absolute;inset:0">
    <div style="position:absolute;left:110px;right:150px;top:320px">
      <div id="r1" class="listrow">Subindo</div><div id="r2" class="listrow">Esfriando</div><div id="r3" class="listrow">Saiu do ar</div>
    </div>
    <div class="panel" style="position:absolute;left:110px;right:150px;top:740px;height:330px;padding:46px">
      <div style="font-size:34px;color:var(--muted)">Por que está aqui</div>
      <div id="w1" style="position:absolute;left:46px;right:46px;top:120px;font-size:46px;font-weight:600;line-height:1.3">+110 anúncios desde a leitura anterior <span class="chip" style="font-size:28px;padding:6px 18px;background:#FFF1E0;color:var(--orange)">hipótese</span></div>
      <div id="w2" style="position:absolute;left:46px;right:46px;top:120px;font-size:46px;font-weight:600;line-height:1.3;opacity:0">Perdeu mais de 20% dos anúncios</div>
      <div id="w3" style="position:absolute;left:46px;right:46px;top:120px;font-size:46px;font-weight:600;line-height:1.3;opacity:0">Não apareceu na última mineração</div>
    </div>
    <div class="foot">Anúncios ativos são sinal, não prova de venda.</div>
  </div>
</div>

<!-- 9 -->
<div id="s9" class="clip scene" data-start="32.0" data-duration="3.3" data-track-index="0" style="z-index:3">
  <div id="s9w" style="position:absolute;inset:0">
    <div style="position:absolute;left:110px;right:150px;top:320px;display:flex;align-items:center;justify-content:center;gap:40px">
      <div class="toggle" id="s9tg"><div class="knob" id="s9k"></div></div><div class="h3">Modelagem</div>
    </div>
    <div class="panel" style="position:absolute;left:110px;right:150px;top:520px;padding:48px">
      <div id="m1" style="font-size:40px;font-weight:700">Promessa</div><div id="k1" class="skel" style="width:85%;margin-top:18px"></div>
      <div id="m2" style="font-size:40px;font-weight:700;margin-top:44px">Mecanismo</div><div id="k2" class="skel" style="width:70%;margin-top:18px"></div>
      <div id="m3" style="font-size:40px;font-weight:700;margin-top:44px">Ângulos</div><div id="k3" class="skel" style="width:78%;margin-top:18px"></div>
    </div>
    <div class="h2" style="position:absolute;left:110px;right:150px;top:1010px;text-align:center;font-size:68px">{W("A IA modela a [sua versão.]")}</div>
  </div>
</div>

<!-- 10 -->
<div id="s10" class="clip scene" data-start="34.9" data-duration="2.4" data-track-index="1" style="z-index:5">
  <div id="s10g" class="ground" style="background:#fff"></div>
  <div class="stage"><div class="h1" id="s10t">{W("Poupa tempo<br/>[de verdade.]")}</div></div>
</div>

<!-- 11 -->
<div id="s11" class="clip scene" data-start="36.9" data-duration="3.1" data-track-index="0" style="z-index:6">
  <div id="s11g" class="ground" style="background:#0071E3"></div>
  <div class="stage" style="color:#fff">
    <div id="s11icon" style="width:190px;height:190px;border-radius:50px;background:#fff;display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 352 533" width="84" fill="#0071E3"><polygon points="{BOLT}"/></svg></div>
    <div class="h1" style="margin-top:50px">{W("Lança Radar")}</div>
    <div style="margin-top:36px;font-size:52px;font-weight:600">{W("3 dias grátis · R$ 47/mês")}</div>
  </div>
</div>

</div>
<script>
const tl = gsap.timeline({{ paused: true }});
const X = "expo.out", P4 = "power4.out", IN = "power3.in", IO = "power2.inOut";
const words = (sel, t, opt = {{}}) => tl.from(sel + " .w", Object.assign({{ opacity: 0, filter: "blur(14px)", y: 18, duration: .5, stagger: .08, ease: P4 }}, opt), t);

// fundo vivo
tl.to("#blobA", {{ x: 700, y: 500, duration: 40, ease: "none" }}, 0)
  .to("#blobB", {{ x: -650, y: -700, duration: 40, ease: "none" }}, 0);

// 1 gancho: já na tela no quadro 0, as palavras seguintes entram
tl.from("#s1 .h1:first-child .w", {{ opacity: .25, filter: "blur(6px)", duration: .5, stagger: .1, ease: P4 }}, 0);
words("#s1 .h1:last-child", 1.3, {{ stagger: .1 }});
tl.fromTo("#chato", {{ rotation: 0 }}, {{ keyframes: [{{ rotation: -7, duration: .07 }}, {{ rotation: 6, duration: .07 }}, {{ rotation: -4, duration: .07 }}, {{ rotation: 0, duration: .1 }}] }}, 2.2)
  .to("#s1w", {{ y: -520, opacity: 0, filter: "blur(16px)", duration: .4, ease: IN }}, 3.85);

// 2 busca, cartões caindo, horas
tl.from("#s2s", {{ y: 520, filter: "blur(16px)", duration: .6, ease: X }}, 3.95);
words("#s2t", 4.3);
const q = document.getElementById("s2q");
const seq = ["receita", "pack", "kit professora", "low ticket validado"];
let tot = 0; const marks = []; seq.forEach(w => {{ marks.push([tot, w]); tot += w.length * 2 + 5; }});
const st = {{ i: 0 }};
tl.to(st, {{ i: tot, duration: 3.7, ease: "none", onUpdate: () => {{ const k = Math.floor(st.i); let out = "";
  for (const [m, w] of marks) if (k >= m) {{ const r = k - m, L = w.length; out = r < L ? w.slice(0, r) : r < L + 5 ? w : w.slice(0, Math.max(0, 2 * L + 5 - r)); }}
  q.textContent = out; }} }}, 4.4);
tl.to("#caret", {{ keyframes: [{{ opacity: 0, duration: .01 }}, {{ opacity: 0, duration: .25 }}, {{ opacity: 1, duration: .01 }}, {{ opacity: 1, duration: .25 }}], repeat: 12 }}, 4.0);
document.querySelectorAll(".fall").forEach((c, i) => {{
  tl.to(c, {{ y: 2500, rotation: (i % 2 ? 1 : -1) * (25 + i * 6), duration: 2.4, ease: "power2.in" }}, 6.6 + i * .32);
}});
tl.from("#s2h", {{ scale: .7, opacity: 0, filter: "blur(14px)", duration: .55, ease: "back.out(1.6)" }}, 8.1)
  .to("#s2hand", {{ rotation: 1440, svgOrigin: "50 50", duration: 2.7, ease: "power2.in" }}, 8.2)
  .to("#s2hand2", {{ rotation: 120, svgOrigin: "50 50", duration: 2.7, ease: "power2.in" }}, 8.2)
  .to("#s2w", {{ opacity: 0, filter: "blur(12px)", scale: .96, duration: .22, ease: IN }}, 10.8);

// 3 carimbo
tl.from("#s3c", {{ scale: 1.15, opacity: 0, filter: "blur(14px)", duration: .45, ease: X }}, 10.95)
  .from("#s3stamp", {{ scale: 2.4, opacity: 0, rotation: -10, duration: .3, ease: "back.out(2.2)" }}, 11.35)
  .fromTo("#s3c", {{ x: 0 }}, {{ keyframes: [{{ x: -14, duration: .05 }}, {{ x: 12, duration: .05 }}, {{ x: -6, duration: .05 }}, {{ x: 0, duration: .06 }}] }}, 11.55);
words("#s3", 11.45, {{ stagger: .07 }});
tl.to("#s3w", {{ x: -1200, filter: "blur(18px)", duration: .32, ease: IN }}, 12.95);

// 4 liga e desliga
tl.from("#s4ad", {{ x: 1200, filter: "blur(18px)", duration: .55, ease: X }}, 13.05);
[13.8, 14.35, 14.9, 15.45].forEach((t, i) => {{
  tl.to("#s4on", {{ opacity: i % 2 ? 1 : 0, duration: .08 }}, t).to("#s4off", {{ opacity: i % 2 ? 0 : 1, duration: .08 }}, t)
    .to("#s4ad", {{ keyframes: [{{ scale: .97, duration: .07 }}, {{ scale: 1, duration: .15 }}] }}, t);
}});
words("#s4", 13.6);
tl.to("#s4w", {{ opacity: 0, filter: "blur(10px)", duration: .2 }}, 16.95);

// 5 Agora: a tela clareia e o ícone abre a próxima
tl.from("#s5g", {{ opacity: 0, duration: .35, ease: IO }}, 16.9)
  .from("#s5a .w", {{ scale: 1.35, opacity: 0, filter: "blur(20px)", duration: .55, ease: X }}, 17.05)
  .from("#s5icon", {{ scale: 0, rotation: -25, duration: .7, ease: "back.out(1.7)" }}, 18.1);
words("#s5 .h2", 18.35);
tl.to("#s5a, #s5 .h2", {{ opacity: 0, filter: "blur(10px)", duration: .25 }}, 20.35)
  .to("#s5icon", {{ scale: 16, borderRadius: 0, duration: .55, ease: IN }}, 20.45)
  .to("#s5", {{ opacity: 0, duration: .25 }}, 20.95);

// 6 as 3 da semana
words("#s6t", 20.95);
tl.from("#s6c3", {{ y: 1100, rotation: 12, duration: .8, ease: X }}, 21.2)
  .from("#s6c2", {{ y: 1100, rotation: -10, duration: .8, ease: X }}, 21.38)
  .from("#s6c1", {{ y: 1100, rotation: 6, duration: .8, ease: X }}, 21.56)
  .to("#s6c3", {{ x: 170, rotation: 7, duration: .7, ease: P4 }}, 22.5)
  .to("#s6c2", {{ x: 85, rotation: 3.5, duration: .7, ease: P4 }}, 22.5)
  .to("#s6t", {{ opacity: 0, filter: "blur(10px)", duration: .25 }}, 24.6)
  .to("#s6c1", {{ scale: 3.2, opacity: 0, filter: "blur(20px)", duration: .55, ease: IN }}, 24.6)
  .to("#s6c2, #s6c3", {{ opacity: 0, filter: "blur(12px)", duration: .3 }}, 24.6);

// 7 120 -> 230
tl.from("#s7w", {{ scale: .82, opacity: 0, filter: "blur(18px)", duration: .6, ease: X }}, 24.95);
words("#s7", 25.1);
const n = {{ v: 120 }}, nEl = document.getElementById("s7n");
const line = document.getElementById("s7line"); line.style.strokeDasharray = 1100; line.style.strokeDashoffset = 1100;
tl.to(line, {{ strokeDashoffset: 0, duration: 2.3, ease: IO }}, 25.4)
  .from("#s7area", {{ opacity: 0, duration: 1.2 }}, 26.3)
  .to(n, {{ v: 230, duration: 2.3, ease: IO, onUpdate: () => nEl.textContent = Math.round(n.v) }}, 25.4)
  .from("#s7dot", {{ scale: 0, transformOrigin: "50% 50%", duration: .5, ease: "back.out(3)" }}, 27.6)
  .from("#s7d", {{ scale: .6, opacity: 0, duration: .45, ease: "back.out(2)" }}, 27.7)
  .from("#s7f", {{ opacity: 0, duration: .5 }}, 25.8)
  .to("#s7w", {{ x: -1200, filter: "blur(18px)", duration: .32, ease: IN }}, 28.9);

// 8 subindo / esfriando / saiu do ar
tl.from("#s8w", {{ x: 1200, filter: "blur(18px)", duration: .55, ease: X }}, 28.95);
const rows = ["#r1", "#r2", "#r3"], cols = ["#0071E3", "#C25E00", "#D70015"], ws = ["#w1", "#w2", "#w3"];
rows.forEach((r, i) => {{
  const t = 29.4 + i * .95;
  tl.to(r, {{ color: cols[i], x: 24, duration: .35, ease: P4 }}, t);
  if (i > 0) tl.to(rows[i - 1], {{ color: "#C7C7CC", x: 0, duration: .3 }}, t)
    .to(ws[i - 1], {{ opacity: 0, y: -24, filter: "blur(8px)", duration: .2 }}, t)
    .fromTo(ws[i], {{ opacity: 0, y: 24, filter: "blur(8px)" }}, {{ opacity: 1, y: 0, filter: "blur(0px)", duration: .35, ease: P4 }}, t + .08);
}});
tl.from("#w1", {{ opacity: 0, y: 24, filter: "blur(8px)", duration: .35, ease: P4 }}, 29.5)
  .to("#s8w", {{ opacity: 0, filter: "blur(12px)", scale: .96, duration: .22 }}, 32.0);

// 9 modelagem
tl.from("#s9w", {{ opacity: 0, filter: "blur(14px)", scale: 1.04, duration: .35, ease: X }}, 32.05)
  .to("#s9k", {{ x: 84, duration: .35, ease: "back.out(2)" }}, 32.45)
  .to("#s9tg", {{ backgroundColor: "#34C759", duration: .3 }}, 32.45);
["1", "2", "3"].forEach((k, i) => {{
  tl.from("#m" + k, {{ opacity: 0, x: -30, duration: .35, ease: P4 }}, 32.75 + i * .28)
    .from("#k" + k, {{ scaleX: 0, transformOrigin: "0 50%", duration: .5, ease: P4 }}, 32.85 + i * .28);
}});
words("#s9", 33.35);

// 10 poupa tempo
tl.from("#s10g", {{ opacity: 0, duration: .35, ease: IO }}, 34.9);
words("#s10", 35.05, {{ stagger: .1 }});
tl.fromTo("#s10 .w.blue", {{ color: "#C7C7CC" }}, {{ color: "#0071E3", duration: .3, stagger: .1 }}, 35.6);

// 11 fecho: o azul abre em círculo
tl.fromTo("#s11g", {{ clipPath: "circle(0% at 50% 50%)" }}, {{ clipPath: "circle(80% at 50% 50%)", duration: .6, ease: IO }}, 36.9)
  .from("#s11icon", {{ scale: 0, rotation: -20, duration: .75, ease: "back.out(1.7)" }}, 37.2);
words("#s11", 37.45);

window.__timelines = window.__timelines || {{}};
window.__timelines["main"] = tl;
</script>
</body>
</html>
'''
open('index.html', 'w').write(page)
