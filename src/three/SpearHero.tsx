import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, invalidate, useFrame } from "@react-three/fiber";
import { Environment, Html, Lightformer, PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";

// "A lança forjada" (seções 12.3 e 13.1-1): um objeto só, em metal escovado com a ponta em vidro. Com o scroll, a
// lança se abre em 9 peças, uma por ferramenta, cada uma com o nome em HTML ancorado no 3D. Geometria feita em código
// (troca por um GLB do Blender quando o modelo existir). O nome das peças nunca fica só no canvas.
// Orçamento (12.6): frameloop "demand" (só desenha quando o scroll muda), DPR até 1,5, qualidade cai se o FPS cair.

const PIECES = 9;
const LEN = 1.05; // comprimento de cada segmento do cabo

function Spear({ progress, names, accent }: { progress: MutableRefObject<number>; names: string[]; accent: string }) {
  const group = useRef<THREE.Group>(null);
  const segs = useRef<(THREE.Group | null)[]>([]);
  const [labels, setLabels] = useState(0);

  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8a867c", metalness: 0.85, roughness: 0.28 }), []);
  const band = useMemo(() => new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.45, metalness: 0.4, roughness: 0.4 }), [accent]);
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#ffd9cc", transmission: 0.85, thickness: 0.8, roughness: 0.12, ior: 1.5, metalness: 0, clearcoat: 1, attenuationColor: new THREE.Color("#ff4d1a"), attenuationDistance: 1.2 }), []);
  useEffect(() => () => { metal.dispose(); band.dispose(); glass.dispose(); }, [metal, band, glass]);

  useFrame((state) => {
    const p = progress.current; // 0 = lança inteira, 1 = vista explodida
    const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2; // curva de entrada e saída
    const total = PIECES * LEN;
    segs.current.forEach((g, i) => {
      if (!g) return;
      // Fechada: as peças em linha formam a lança. Aberta: uma grade 3 × 3, uma peça por ferramenta.
      const lineX = (i * LEN - total / 2 + LEN / 2) * 0.72;
      const col = i % 3;
      const row = Math.floor(i / 3);
      const gridX = (col - 1) * 2.15;
      const gridY = (1 - row) * 1.35 + 0.1;
      g.position.x = lineX + (gridX - lineX) * e;
      g.position.y = gridY * e;
      g.rotation.x = e * 0.5;
      g.scale.setScalar(0.72 + 0.28 * e);
    });
    if (group.current) {
      group.current.rotation.z = 0.32 * (1 - e); // de inclinada (arremesso) para reta (catálogo)
      group.current.rotation.y = -0.35 * (1 - e) + Math.sin(state.clock.elapsedTime * 0.25) * 0.02 * (1 - e);
    }
    const show = e > 0.55 ? 1 : 0;
    if (show !== labels) setLabels(show);
  });

  return (
    <group ref={group}>
      {Array.from({ length: PIECES }, (_, i) => (
        <group key={i} ref={(el) => { segs.current[i] = el; }}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={metal}>
            <cylinderGeometry args={[0.19, 0.19, LEN * 0.9, 32]} />
          </mesh>
          {/* Anel de sinal entre as peças: a "costura" das ferramentas */}
          <mesh position={[LEN * 0.47, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={band}>
            <cylinderGeometry args={[0.23, 0.23, 0.06, 32]} />
          </mesh>
          {i === PIECES - 1 && (
            <mesh position={[LEN * 0.95, 0, 0]} rotation={[0, 0, -Math.PI / 2]} material={glass}>
              <coneGeometry args={[0.42, 1.4, 4]} />
            </mesh>
          )}
          {i === 0 && (
            <mesh position={[-LEN * 0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={metal}>
              <cylinderGeometry args={[0.1, 0.22, 0.35, 32]} />
            </mesh>
          )}
          {labels > 0 && names[i] && (
            <Html position={[0, -0.5, 0]} center style={{ pointerEvents: "none" }}>
              <span className="pop-in block w-max rounded-[2px] border border-[#3b3a35] bg-[#0e0e0c]/90 px-1.5 font-mono text-xs leading-5 text-[#f1efe9]">{names[i]}</span>
            </Html>
          )}
        </group>
      ))}
    </group>
  );
}

export default function SpearHero({ progress, names, accent }: { progress: MutableRefObject<number>; names: string[]; accent: string }) {
  const [dpr, setDpr] = useState(1.5);
  // O scroll (fora do canvas) pede um quadro novo; parado, a GPU descansa
  useEffect(() => {
    let last = -1;
    let raf = 0;
    const tick = () => {
      if (Math.abs(progress.current - last) > 0.001) { last = progress.current; invalidate(); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [progress]);

  return (
    <Canvas frameloop="demand" dpr={[1, dpr]} camera={{ position: [0, 0.4, 7.6], fov: 42 }} gl={{ antialias: true, powerPreference: "low-power", alpha: true }}>
      <PerformanceMonitor onDecline={() => setDpr(1)} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[5, 6, 4]} intensity={2.2} />
      <directionalLight position={[-6, -2, -3]} intensity={0.6} color={accent} />
      {/* Reflexos do metal gerados aqui mesmo (sem baixar HDR de fora) */}
      <Environment resolution={64}>
        <Lightformer form="rect" intensity={3} position={[0, 4, -4]} scale={[10, 2, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[-6, 0, 2]} scale={[2, 6, 1]} />
        <Lightformer form="ring" color={accent} intensity={2} position={[5, -1, 3]} scale={2} />
      </Environment>
      <Spear progress={progress} names={names} accent={accent} />
    </Canvas>
  );
}
