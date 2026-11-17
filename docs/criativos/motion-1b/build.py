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
.phone {{ position:absolute; left:325px; width:430px; height:915px; border-radius:68px; background:#111; padding:14px; box-shadow:0 40px 120px rgba(0,0,0,.22); }}
.screen {{ position:relative; width:402px; height:887px; border-radius:56px; overflow:hidden; background:#F5F5F7; }}
.screen img {{ position:absolute; left:0; top:0; width:402px; }}
.tag {{ position:absolute; background:#fff; border-radius:28px; padding:22px 30px; font-size:36px; font-weight:700; box-shadow:0 20px 60px rgba(0,0,0,.16); z-index:5; }}
.tag.big {{ font-size:52px; line-height:1.1; color:#0071E3; }}
.lbl {{ position:absolute; left:0; top:0; font-weight:700; white-space:nowrap; z-index:6; }}
.laptop {{ position:absolute; left:72px; width:936px; z-index:2; }}
.lid {{ background:#1C1C1E; border-radius:30px 30px 10px 10px; padding:18px 18px 24px; box-shadow:0 40px 100px rgba(0,0,0,.20); }}
.scr {{ position:relative; width:900px; height:562px; overflow:hidden; border-radius:6px; background:#F5F5F7; }}
.zoom {{ position:absolute; left:0; top:0; width:900px; height:562px; transform-origin:0 0; }}
.zoom img {{ display:block; width:900px; height:562px; }}
.base {{ height:28px; margin:0 -44px; background:linear-gradient(#E3E3E8,#B8B8BE); border-radius:2px 2px 34px 34px; position:relative; }}
.base::after {{ content:""; position:absolute; left:50%; top:0; width:150px; height:10px; margin-left:-75px; background:#C9C9CF; border-radius:0 0 10px 10px; }}
.ring {{ position:absolute; border:5px solid #0071E3; border-radius:40px; box-shadow:0 0 0 10px rgba(0,113,227,.18); }}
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

<!-- 6 radar no celular -->
<div id="s6" class="clip scene" data-start="20.8" data-duration="4.5" data-track-index="1" style="z-index:4">
  <div id="s6t" class="h3" style="position:absolute;left:110px;right:150px;top:270px;text-align:center">{W("As que estão subindo,<br/>[toda segunda e quinta.]")}</div>
  <div id="lp6" class="laptop" style="top:540px"><div class="lid"><div class="scr"><div id="z6" class="zoom"><img src="assets/d-radar0.png"/></div></div></div><div class="base"></div></div>
  <div id="tag6" class="tag" style="left:110px;top:1150px">Subindo há 2 leituras</div>
</div>

<!-- 7 gráfico da mineração, solto no vídeo -->
<div id="s7" class="clip scene" data-start="24.9" data-duration="4.4" data-track-index="0" style="z-index:3">
  <div id="s7t" class="h3" style="position:absolute;left:110px;right:150px;top:270px;text-align:center">{W("Com os [números] de cada uma…")}</div>
  <div id="s7f" class="foot" style="top:410px">Anúncios ativos por leitura · sinal, não prova de venda.</div>
  <svg id="chart" style="position:absolute;left:60px;top:470px" width="960" height="760" viewBox="0 0 960 760">
    <defs><clipPath id="reveal"><rect id="revealR" x="0" y="0" width="0" height="760"/></clipPath>
      <linearGradient id="fillB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0071E3" stop-opacity=".18"/><stop offset="1" stop-color="#0071E3" stop-opacity="0"/></linearGradient></defs>
    <g id="grid" stroke="#E2E2E7" stroke-width="2"><line x1="70" y1="620" x2="600" y2="620"/><line x1="70" y1="340" x2="600" y2="340"/><line x1="70" y1="60" x2="600" y2="60"/></g>
    <g id="ylab" font-size="28" fill="#8E8E93" font-family="Inter"><text x="0" y="630">0</text><text x="0" y="350">125</text><text x="0" y="70">250</text></g>
    <g clip-path="url(#reveal)"><path d="M70.0,409.4 L110.8,373.6 L341.8,194.4 L491.3,351.2 L600.0,104.8 L600.0,620 L70.0,620 Z" fill="url(#fillB)"/><path d="M70.0,409.4 L110.8,373.6 L341.8,194.4 L491.3,351.2 L600.0,104.8" fill="none" stroke="#0071E3" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"/><path d="M110.8,465.4 L341.8,351.2 L491.3,284.0 L600.0,328.8" fill="none" stroke="#1D1D1F" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M110.8,467.7 L341.8,570.7 L600.0,503.5" fill="none" stroke="#8E8E93" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M110.8,546.1 L341.8,525.9 L491.3,400.5 L600.0,620.0" fill="none" stroke="#D70015" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/></g>
    <g id="xlab" font-size="30" fill="#6E6E73" font-family="Inter"><text x="32" y="672">08/10</text><text x="304" y="672">28/10</text><text x="453" y="672">08/11</text><text x="562" y="672">16/11</text></g>
    <line id="sweep" x1="0" y1="20" x2="0" y2="640" stroke="#1D1D1F" stroke-width="2" stroke-dasharray="6 8" opacity=".35"/>
    <g id="hd0" opacity="0"><circle r="11" fill="#0071E3"/></g><g id="hd1" opacity="0"><circle r="8" fill="#1D1D1F"/></g><g id="hd2" opacity="0"><circle r="8" fill="#8E8E93"/></g><g id="hd3" opacity="0"><circle r="8" fill="#D70015"/></g>
  </svg>
  <div id="lb0" class="lbl" style="color:#0071E3;font-size:32px;opacity:0"></div><div id="lb1" class="lbl" style="color:#1D1D1F;font-size:27px;opacity:0"></div><div id="lb2" class="lbl" style="color:#8E8E93;font-size:27px;opacity:0"></div><div id="lb3" class="lbl" style="color:#D70015;font-size:27px;opacity:0"></div>
  <div id="datechip" class="chip" style="position:absolute;top:440px;left:0;background:#1D1D1F;color:#fff;font-size:30px;padding:8px 20px">08/10</div>
</div>

<!-- 8 o porquê, no celular -->
<div id="s8" class="clip scene" data-start="28.9" data-duration="3.4" data-track-index="1" style="z-index:4">
  <div id="s8t" class="h3" style="position:absolute;left:110px;right:150px;top:270px;text-align:center">{W("…e o [porquê] de estar escalando.")}</div>
  <div id="lp8" class="laptop" style="top:540px"><div class="lid"><div class="scr"><div id="z8" class="zoom"><img src="assets/d-oferta0.png"/></div></div></div><div class="base"></div></div>
  <div id="tag8" class="tag" style="left:110px;top:1150px"><span class="chip" style="font-size:26px;padding:4px 14px;background:#FFF1E0;color:#C25E00">hipótese</span> Vale abrir o destino</div>
</div>

<!-- 9 a oferta entra na trilha -->
<div id="s9" class="clip scene" data-start="32.0" data-duration="3.3" data-track-index="1" style="z-index:4">
  <div id="s9t" class="h3" style="position:absolute;left:110px;right:150px;top:270px;text-align:center">{W("E a IA te ajuda a<br/>[modelar a sua versão.]")}</div>
  <div id="lp9" class="laptop" style="top:540px"><div class="lid"><div class="scr"><div id="z9" class="zoom"><img src="assets/d-trilha0.png"/><div id="ring9" class="ring" style="left:174px;top:158px;width:152px;height:34px;border-width:3px;border-radius:20px;box-shadow:0 0 0 6px rgba(0,113,227,.18)"></div></div></div></div><div class="base"></div></div>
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
    <div style="margin-top:36px;font-size:56px;font-weight:700">{W("por apenas R$ 47/mês.")}</div>
    <div style="margin-top:18px;font-size:46px;font-weight:500;opacity:.9">{W("Um dia de oferta validada.")}</div>
  </div>
</div>

<!-- efeitos sonoros (Pixabay, uso comercial liberado) -->
<audio id="sfx0" class="clip" src="assets/sfx/pop.mp3" data-start="0.45" data-duration="0.72" data-track-index="20" data-volume="0.3"></audio>
<audio id="sfx1" class="clip" src="assets/sfx/glitch-3.mp3" data-start="1.0" data-duration="3.10" data-track-index="21" data-volume="0.28"></audio>
<audio id="sfx2" class="clip" src="assets/sfx/whoosh.mp3" data-start="3.8" data-duration="0.57" data-track-index="22" data-volume="0.45"></audio>
<audio id="sfx3" class="clip" src="assets/sfx/typing.mp3" data-start="4.4" data-duration="1.50" data-track-index="20" data-volume="0.3"></audio>
<audio id="sfx4" class="clip" src="assets/sfx/typing.mp3" data-start="5.9" data-duration="1.50" data-track-index="21" data-volume="0.3"></audio>
<audio id="sfx5" class="clip" src="assets/sfx/whoosh-short.mp3" data-start="6.6" data-duration="0.57" data-track-index="22" data-volume="0.25"></audio>
<audio id="sfx6" class="clip" src="assets/sfx/whoosh-short.mp3" data-start="7.25" data-duration="0.57" data-track-index="20" data-volume="0.2"></audio>
<audio id="sfx7" class="clip" src="assets/sfx/pop.mp3" data-start="8.1" data-duration="0.72" data-track-index="21" data-volume="0.45"></audio>
<audio id="sfx8" class="clip" src="assets/sfx/whoosh-short.mp3" data-start="10.75" data-duration="0.57" data-track-index="22" data-volume="0.35"></audio>
<audio id="sfx9" class="clip" src="assets/sfx/impact-bass-1.mp3" data-start="11.4" data-duration="2.12" data-track-index="20" data-volume="0.5"></audio>
<audio id="sfx10" class="clip" src="assets/sfx/whoosh.mp3" data-start="12.9" data-duration="0.57" data-track-index="21" data-volume="0.45"></audio>
<audio id="sfx11" class="clip" src="assets/sfx/click.mp3" data-start="13.8" data-duration="0.37" data-track-index="22" data-volume="0.4"></audio>
<audio id="sfx12" class="clip" src="assets/sfx/click.mp3" data-start="14.35" data-duration="0.37" data-track-index="20" data-volume="0.4"></audio>
<audio id="sfx13" class="clip" src="assets/sfx/click.mp3" data-start="14.9" data-duration="0.37" data-track-index="21" data-volume="0.4"></audio>
<audio id="sfx14" class="clip" src="assets/sfx/click.mp3" data-start="15.45" data-duration="0.37" data-track-index="22" data-volume="0.4"></audio>
<audio id="sfx15" class="clip" src="assets/sfx/whoosh-short.mp3" data-start="16.85" data-duration="0.57" data-track-index="20" data-volume="0.35"></audio>
<audio id="sfx16" class="clip" src="assets/sfx/impact-bass-1.mp3" data-start="17.05" data-duration="2.12" data-track-index="21" data-volume="0.45"></audio>
<audio id="sfx17" class="clip" src="assets/sfx/pop.mp3" data-start="18.15" data-duration="0.72" data-track-index="22" data-volume="0.45"></audio>
<audio id="sfx18" class="clip" src="assets/sfx/whoosh.mp3" data-start="20.4" data-duration="0.57" data-track-index="20" data-volume="0.5"></audio>
<audio id="sfx19" class="clip" src="assets/sfx/whoosh-short.mp3" data-start="21.1" data-duration="0.57" data-track-index="21" data-volume="0.35"></audio>
<audio id="sfx20" class="clip" src="assets/sfx/whoosh-short.mp3" data-start="22.1" data-duration="0.57" data-track-index="22" data-volume="0.2"></audio>
<audio id="sfx21" class="clip" src="assets/sfx/pop.mp3" data-start="23.05" data-duration="0.72" data-track-index="20" data-volume="0.45"></audio>
<audio id="sfx22" class="clip" src="assets/sfx/whoosh.mp3" data-start="24.55" data-duration="0.57" data-track-index="21" data-volume="0.45"></audio>
<audio id="sfx23" class="clip" src="assets/sfx/whoosh-short.mp3" data-start="25.0" data-duration="0.57" data-track-index="22" data-volume="0.3"></audio>
<audio id="sfx24" class="clip" src="assets/sfx/key-press.mp3" data-start="25.3" data-duration="0.40" data-track-index="20" data-volume="0.35"></audio>
<audio id="sfx25" class="clip" src="assets/sfx/key-press.mp3" data-start="25.87" data-duration="0.40" data-track-index="21" data-volume="0.35"></audio>
<audio id="sfx26" class="clip" src="assets/sfx/key-press.mp3" data-start="26.77" data-duration="0.40" data-track-index="22" data-volume="0.35"></audio>
<audio id="sfx27" class="clip" src="assets/sfx/key-press.mp3" data-start="27.27" data-duration="0.40" data-track-index="20" data-volume="0.35"></audio>
<audio id="sfx28" class="clip" src="assets/sfx/ping.mp3" data-start="28.2" data-duration="1.32" data-track-index="21" data-volume="0.45"></audio>
<audio id="sfx29" class="clip" src="assets/sfx/whoosh.mp3" data-start="28.8" data-duration="0.57" data-track-index="22" data-volume="0.45"></audio>
<audio id="sfx30" class="clip" src="assets/sfx/whoosh-short.mp3" data-start="29.5" data-duration="0.57" data-track-index="20" data-volume="0.2"></audio>
<audio id="sfx31" class="clip" src="assets/sfx/pop.mp3" data-start="30.3" data-duration="0.72" data-track-index="21" data-volume="0.45"></audio>
<audio id="sfx32" class="clip" src="assets/sfx/whoosh.mp3" data-start="31.9" data-duration="0.57" data-track-index="22" data-volume="0.45"></audio>
<audio id="sfx33" class="clip" src="assets/sfx/click-soft.mp3" data-start="32.8" data-duration="0.37" data-track-index="20" data-volume="0.45"></audio>
<audio id="sfx34" class="clip" src="assets/sfx/whoosh-short.mp3" data-start="33.7" data-duration="0.57" data-track-index="21" data-volume="0.2"></audio>
<audio id="sfx35" class="clip" src="assets/sfx/whoosh-short.mp3" data-start="34.85" data-duration="0.57" data-track-index="22" data-volume="0.35"></audio>
<audio id="sfx36" class="clip" src="assets/sfx/whoosh.mp3" data-start="36.85" data-duration="0.57" data-track-index="20" data-volume="0.45"></audio>
<audio id="sfx37" class="clip" src="assets/sfx/impact-bass-1.mp3" data-start="37.2" data-duration="2.12" data-track-index="21" data-volume="0.5"></audio>
<audio id="sfx38" class="clip" src="assets/sfx/sparkle.mp3" data-start="37.6" data-duration="1.80" data-track-index="22" data-volume="0.35"></audio>

</div>
<script>
const tl = gsap.timeline({{ paused: true }});
const X = "expo.out", P4 = "power4.out", IN = "power3.in", IO = "power2.inOut";
const words = (sel, t, opt = {{}}) => tl.from(sel + " .w", Object.assign({{ opacity: 0, filter: "blur(14px)", y: 18, duration: .5, stagger: .08, ease: P4 }}, opt), t);

// fundo vivo
tl.to("#blobA", {{ x: 700, y: 500, duration: 40, ease: "none" }}, 0)
  .to("#blobB", {{ x: -650, y: -700, duration: 40, ease: "none" }}, 0);

// 1 gancho: já na tela no quadro 0, as palavras seguintes entram
tl.from("#s1 .h1:first-child .w", {{ opacity: .25, filter: "blur(6px)", duration: .3, stagger: .06, ease: P4 }}, 0);
words("#s1 .h1:last-child", 0.45, {{ stagger: .055, duration: .32 }});
tl.fromTo("#chato", {{ rotation: 0 }}, {{ keyframes: [{{ rotation: -7, duration: .07 }}, {{ rotation: 6, duration: .07 }}, {{ rotation: -4, duration: .07 }}, {{ rotation: 0, duration: .1 }}] }}, 1.0)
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

// 6 radar no celular: sobe de baixo e rola até as 3 da semana
words("#s6t", 20.95);
tl.from("#lp6", {{ y: 1300, rotationX: 25, duration: .9, ease: X }}, 21.1)
  .to("#z6", {{ x: -345, y: -281, scale: 1.5, duration: 1.3, ease: IO }}, 22.1)
  .from("#tag6", {{ scale: .5, opacity: 0, x: -40, duration: .5, ease: "back.out(2)" }}, 23.0)
  .to("#s6t, #tag6", {{ opacity: 0, filter: "blur(10px)", duration: .25 }}, 24.6)
  .to("#lp6", {{ scale: 2.6, opacity: 0, filter: "blur(18px)", duration: .55, ease: IN }}, 24.6);

// 7 gráfico: a data corre e as linhas se desenham com nome e valor na ponta
words("#s7t", 25.0);
tl.from("#chart", {{ opacity: 0, y: 40, filter: "blur(14px)", duration: .6, ease: X }}, 24.95)
  .from("#s7f", {{ opacity: 0, duration: .5 }}, 25.3);
const SER = [{{"name": "Marcenaria", "pts": [[70.0, 409.4, 94], [110.8, 373.6, 110], [341.8, 194.4, 190], [491.3, 351.2, 120], [600.0, 104.8, 230]]}}, {{"name": "NPK Natural", "pts": [[110.8, 465.4, 69], [341.8, 351.2, 120], [491.3, 284.0, 150], [600.0, 328.8, 130]]}}, {{"name": "Pregação p/ mulheres", "pts": [[110.8, 467.7, 68], [341.8, 570.7, 22], [600.0, 503.5, 52]]}}, {{"name": "Parábolas", "pts": [[110.8, 546.1, 33], [341.8, 525.9, 42], [491.3, 400.5, 98], [600.0, 620.0, 0]]}}], X0c = 70, X1c = 600, DAYS = [0,3,20,31,39], DATES = ["08/10","11/10","28/10","08/11","16/11"];
const pr = {{ x: X0c - 4 }};
const chip = document.getElementById("datechip"), sweep = document.getElementById("sweep"), rr = document.getElementById("revealR");
function drawChart() {{
  const x = pr.x; rr.setAttribute("width", x + 6); sweep.setAttribute("x1", x); sweep.setAttribute("x2", x);
  const day = Math.max(0, Math.min(39, (x - X0c) / (X1c - X0c) * 39));
  let di = 0; for (let k = 0; k < DAYS.length; k++) if (day >= DAYS[k] - .5) di = k;
  chip.textContent = DATES[di]; chip.style.transform = `translateX(${{60 + x - chip.offsetWidth / 2}}px)`;
  const L = [];
  SER.forEach((s, i) => {{
    const g = document.getElementById("hd" + i), lb = document.getElementById("lb" + i), P = s.pts;
    if (x < P[0][0]) {{ g.setAttribute("opacity", 0); lb.style.opacity = 0; return; }}
    let k = 0; while (k < P.length - 1 && P[k + 1][0] <= x) k++;
    let px, py, v;
    if (k === P.length - 1) {{ [px, py, v] = P[k]; }} else {{ const a = P[k], b = P[k + 1], t = (x - a[0]) / (b[0] - a[0]); px = x; py = a[1] + (b[1] - a[1]) * t; v = a[2] + (b[2] - a[2]) * t; }}
    g.setAttribute("opacity", 1); g.setAttribute("transform", `translate(${{px}},${{py}})`);
    lb.textContent = `${{s.name}} · ${{Math.round(v)}}${{(k === P.length - 1 && P[k][2] === 0) ? " · saiu do ar" : ""}}`;
    L.push({{ lb, px, py }});
  }});
  L.sort((a, b) => a.py - b.py);
  let last = -1e9;
  L.forEach(o => {{ const y = Math.max(o.py + 10, last + 38); last = y; o.lb.style.transform = `translate(${{60 + o.px + 22}}px, ${{470 + y - 30}}px)`; o.lb.style.opacity = 1; }});
}}
drawChart();
tl.fromTo(pr, {{ x: X0c - 4 }}, {{ x: X1c, duration: 2.9, ease: "power1.inOut", onUpdate: drawChart }}, 25.3)
  .to("#sweep, #datechip", {{ opacity: 0, duration: .3 }}, 28.3)
  .to("#s7t, #s7f", {{ opacity: 0, filter: "blur(10px)", duration: .22 }}, 28.75)
  .to("#chart", {{ x: -1200, filter: "blur(18px)", duration: .32, ease: IN }}, 28.85);

// 8 o porquê, no celular
tl.from("#lp8", {{ x: 1200, rotation: 4, filter: "blur(18px)", duration: .6, ease: X }}, 28.95);
words("#s8t", 29.05);
tl.to("#z8", {{ x: -900, y: -563, scale: 2, duration: 1.3, ease: IO }}, 29.5)
  .from("#tag8", {{ scale: .5, opacity: 0, x: -40, duration: .5, ease: "back.out(2)" }}, 30.3)
  .to("#lp8", {{ x: -1200, rotation: -6, filter: "blur(18px)", duration: .35, ease: IN }}, 31.95)
  .to("#s8t, #tag8", {{ opacity: 0, filter: "blur(10px)", duration: .25 }}, 31.95);

// 9 a oferta entra na trilha
tl.from("#lp9", {{ x: 1200, rotation: 4, filter: "blur(18px)", duration: .6, ease: X }}, 32.05);
words("#s9t", 32.25);
tl.from("#ring9", {{ scale: 1.4, opacity: 0, duration: .45, ease: "back.out(2)" }}, 32.8)
  .to("#z9", {{ x: -270, y: -49, scale: 1.6, duration: 1.2, ease: IO }}, 33.7);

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
