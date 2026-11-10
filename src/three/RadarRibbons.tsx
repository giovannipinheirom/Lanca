import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, invalidate, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import type { RadarSeries } from "../lib/radar";
import { prefersReducedMotion } from "../styles/motion";

// Vista 3D do radar (seções 6, 12.3 e 13.2-2): cada oferta vira uma fita com a altura do valor em cada mineração.
// Serve para ver a tendência de várias ofertas ao mesmo tempo; os números ficam no HTML por cima (nunca só no
// canvas) e a tabela da tela continua sendo a alternativa acessível. Carregada sob demanda (React.lazy): o resto
// do app não baixa Three.js. Orçamento (12.6): frameloop "demand", DPR até 1,5 e qualidade menor se o FPS cair.

const W = 10; // largura do eixo X em unidades da cena
const H = 4; // altura máxima
const GAP = 0.9; // distância entre fitas

function cssVar(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function ribbonGeometry(points: (number | null)[], max: number) {
  const n = points.length;
  const pos: number[] = [];
  const x = (i: number) => (n <= 1 ? 0 : (i / (n - 1)) * W - W / 2);
  for (let i = 0; i < n - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (a == null || b == null) continue; // sem leitura: a fita fica aberta naquele trecho
    const ya = (a / max) * H;
    const yb = (b / max) * H;
    // Dois triângulos: do chão até o valor, entre a mineração i e a seguinte
    pos.push(x(i), 0, 0, x(i + 1), 0, 0, x(i + 1), yb, 0);
    pos.push(x(i), 0, 0, x(i + 1), yb, 0, x(i), ya, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function edgeGeometry(points: (number | null)[], max: number) {
  const n = points.length;
  const pts: THREE.Vector3[] = [];
  points.forEach((p, i) => { if (p != null) pts.push(new THREE.Vector3(n <= 1 ? 0 : (i / (n - 1)) * W - W / 2, (p / max) * H, 0)); });
  return new THREE.BufferGeometry().setFromPoints(pts);
}

function Ribbon({ points, max, z, on, dim, color, accent, onOver, onOut, grow }: {
  points: (number | null)[];
  max: number;
  z: number;
  on: boolean;
  dim: boolean;
  color: string;
  accent: string;
  onOver: (e: ThreeEvent<PointerEvent>) => void;
  onOut: () => void;
  grow: number;
}) {
  const geo = useMemo(() => ribbonGeometry(points, max), [points, max]);
  const edge = useMemo(() => edgeGeometry(points, max), [points, max]);
  useEffect(() => () => { geo.dispose(); edge.dispose(); }, [geo, edge]); // libera a memória da GPU ao sair
  return (
    <group position={[0, 0, z]} scale={[1, grow, 1]}>
      <mesh geometry={geo} onPointerOver={onOver} onPointerOut={onOut}>
        <meshStandardMaterial color={on ? accent : color} side={THREE.DoubleSide} transparent opacity={dim ? 0.25 : on ? 0.95 : 0.7} roughness={0.55} metalness={0.15} />
      </mesh>
      <lineSegments geometry={edge}>
        <lineBasicMaterial color={on ? accent : color} transparent opacity={dim ? 0.3 : 1} />
      </lineSegments>
    </group>
  );
}

// A linha do 2D vira fita: a altura cresce até o valor (~500 ms), uma vez só
function useGrow() {
  const [grow, setGrow] = useState(prefersReducedMotion() ? 1 : 0.02);
  const start = useRef<number | null>(null);
  useFrame((state) => {
    if (grow >= 1) return;
    if (start.current == null) start.current = state.clock.elapsedTime;
    const t = Math.min(1, (state.clock.elapsedTime - start.current) / 0.5);
    setGrow(1 - (1 - t) ** 3);
    invalidate();
  });
  return grow;
}

function Scene({ series, focus, onFocus }: { series: RadarSeries; focus: string | null; onFocus: (k: string | null) => void }) {
  const grow = useGrow();
  const max = Math.max(1, ...series.lines.flatMap((l) => l.points.map((p) => p ?? 0)));
  const muted = cssVar("--muted", "#9b978d");
  const accent = cssVar("--primary", "#0071e3");
  const line = cssVar("--line-strong", "#3b3a35");
  const depth = (series.lines.length - 1) * GAP;
  const [hover, setHover] = useState<{ key: string; x: number; y: number; z: number } | null>(null);

  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 8, 6]} intensity={1.4} />
      {/* Chão: grade fina, sem enfeite */}
      <gridHelper args={[W + 2, 10, line, line]} position={[0, 0, depth / 2]} />
      {series.lines.map((l, i) => (
        <Ribbon
          key={l.key}
          points={l.points}
          max={max}
          z={i * GAP}
          grow={grow}
          on={l.key === focus}
          dim={!!focus && l.key !== focus}
          color={muted}
          accent={accent}
          onOver={(e) => {
            e.stopPropagation();
            onFocus(l.key);
            setHover({ key: l.key, x: e.point.x, y: e.point.y, z: i * GAP });
            invalidate();
          }}
          onOut={() => { onFocus(null); setHover(null); invalidate(); }}
        />
      ))}
      {hover && (() => {
        const l = series.lines.find((x) => x.key === hover.key);
        if (!l) return null;
        const n = series.dates.length;
        const idx = n <= 1 ? 0 : Math.round(((hover.x + W / 2) / W) * (n - 1));
        return (
          <Html position={[hover.x, hover.y + 0.4, hover.z]} center style={{ pointerEvents: "none" }}>
            <div className="w-max max-w-56 rounded-[var(--radius-control)] border border-line bg-surface px-2.5 py-1.5 text-sm shadow-[var(--shadow-float)]">
              <p className="truncate font-medium">{l.oferta}</p>
              <p className="font-mono text-xs text-muted">{series.dates[idx]} · <span className="text-fg">{l.points[idx] ?? "—"}</span></p>
            </div>
          </Html>
        );
      })()}
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2.2}
        target={[0, H / 3, depth / 2]}
        onChange={() => invalidate()}
      />
    </>
  );
}

export default function RadarRibbons({ series, focus, onFocus, label }: {
  series: RadarSeries;
  focus: string | null;
  onFocus: (k: string | null) => void;
  label: string;
}) {
  const [dpr, setDpr] = useState(1.5);
  const depth = (series.lines.length - 1) * GAP;
  return (
    <div className="relative h-[340px] w-full" role="img" aria-label={label}>
      <Canvas
        frameloop="demand"
        dpr={[1, dpr]}
        camera={{ position: [-6.5, 5.5, depth + 9], fov: 38 }}
        gl={{ antialias: true, powerPreference: "low-power" }}
        onPointerMissed={() => onFocus(null)}
      >
        <PerformanceMonitor onDecline={() => setDpr(1)} />
        <Scene series={series} focus={focus} onFocus={onFocus} />
      </Canvas>
      <p className="pointer-events-none absolute bottom-2 left-3 font-mono text-xs text-muted">Arraste para girar · altura = valor · uma fita por oferta</p>
    </div>
  );
}
