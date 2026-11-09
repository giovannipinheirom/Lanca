import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Html, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { useInView } from "motion/react";
import * as THREE from "three";

// "A lança forjada" (seções 12.3 e 13.1-1), versão imponente pedida em 09/11/2026: aço escuro polido, ponta de aço
// espelhado e anéis claros. Ela entra voando e girando no próprio eixo, assenta inclinada como num arremesso e segue
// girando devagar, com sombra no chão. Com o scroll, abre em 9 peças, uma por ferramenta, com o nome em HTML.
// Orçamento (12.6): só desenha enquanto o herói está na tela; DPR até 1,5 e cai se o FPS cair.

const PIECES = 9;
const LEN = 1.05; // comprimento de cada segmento do cabo
const INTRO = 1.6; // segundos da entrada

const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);

function Spear({ progress, names }: { progress: MutableRefObject<number>; names: string[] }) {
  const group = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const segs = useRef<(THREE.Group | null)[]>([]);
  const start = useRef<number | null>(null);
  const [labels, setLabels] = useState(0);

  const steel = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#1d1c1a", metalness: 0.95, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.2 }), []);
  const ring = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f4f2ec", metalness: 0.55, roughness: 0.25, emissive: "#ffffff", emissiveIntensity: 0.12 }), []);
  const blade = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#d9d6cf", metalness: 1, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05 }), []);
  useEffect(() => () => { steel.dispose(); ring.dispose(); blade.dispose(); }, [steel, ring, blade]);

  useFrame((state) => {
    const now = state.clock.elapsedTime;
    if (start.current === null) start.current = now;
    const t = now - start.current;
    const intro = easeOut(t / INTRO);

    const p = progress.current; // 0 = lança inteira, 1 = vista explodida
    const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
    const total = PIECES * LEN;
    segs.current.forEach((g, i) => {
      if (!g) return;
      const lineX = (i * LEN - total / 2 + LEN / 2) * 0.74;
      const col = i % 3;
      const row = Math.floor(i / 3);
      const gridX = (col - 1) * 2.15;
      const gridY = (1 - row) * 1.35 + 0.1;
      g.position.x = lineX + (gridX - lineX) * e;
      g.position.y = gridY * e;
      g.rotation.x = e * 0.5;
      g.scale.setScalar(0.74 + 0.26 * e);
    });

    // Em tela estreita a lança (≈ 10 unidades) não cabe inteira: encolhe junto com a largura visível
    const fit = Math.min(1, state.viewport.width / 10.5);
    if (group.current) {
      // Entrada: vem de cima e da direita, como um arremesso, e assenta
      const fly = 1 - intro;
      group.current.position.set(9 * fly - 1.3 * fit * (1 - e), 3.2 * fly + Math.sin(t * 0.9) * 0.06 * intro * (1 - e), -2 * fly);
      group.current.rotation.z = (0.16 + 0.35 * fly) * (1 - e);
      group.current.rotation.y = (-0.3 + Math.sin(t * 0.35) * 0.06) * (1 - e);
      group.current.scale.setScalar((1.2 - 0.2 * e) * fit);
    }
    // Giro no próprio eixo: rápido na chegada, depois devagar; parado quando aberta
    if (spin.current) spin.current.rotation.x = (14 * (1 - intro) + t * 0.45) * (1 - e);

    const show = e > 0.55 ? 1 : 0;
    if (show !== labels) setLabels(show);
  });

  return (
    <group ref={group}>
      <group ref={spin}>
        {Array.from({ length: PIECES }, (_, i) => (
          <group key={i} ref={(el) => { segs.current[i] = el; }}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={steel} castShadow>
              <cylinderGeometry args={[0.2, 0.2, LEN * 0.9, 48]} />
            </mesh>
            {/* Anéis entre as peças: a "costura" das ferramentas */}
            <mesh position={[LEN * 0.47, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={ring}>
              <cylinderGeometry args={[0.245, 0.245, 0.07, 48]} />
            </mesh>
            <mesh position={[LEN * 0.32, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={ring}>
              <cylinderGeometry args={[0.212, 0.212, 0.02, 48]} />
            </mesh>
            {i === PIECES - 1 && (
              <group position={[LEN * 0.6, 0, 0]}>
                <mesh position={[0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={ring}>
                  <cylinderGeometry args={[0.26, 0.2, 0.22, 48]} />
                </mesh>
                <mesh position={[0.95, 0, 0]} rotation={[Math.PI / 4, 0, -Math.PI / 2]} material={blade} castShadow>
                  <coneGeometry args={[0.46, 1.6, 4]} />
                </mesh>
              </group>
            )}
            {i === 0 && (
              <mesh position={[-LEN * 0.58, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={ring}>
                <cylinderGeometry args={[0.12, 0.24, 0.4, 48]} />
              </mesh>
            )}
            {labels > 0 && names[i] && (
              <Html position={[0, -0.55, 0]} center style={{ pointerEvents: "none" }}>
                <span className="pop-in block w-max rounded-full border border-line-strong bg-bg/90 px-2.5 py-0.5 text-xs text-fg">{names[i]}</span>
              </Html>
            )}
          </group>
        ))}
      </group>
    </group>
  );
}

export default function SpearHero({ progress, names }: { progress: MutableRefObject<number>; names: string[]; accent?: string }) {
  const [dpr, setDpr] = useState(1.5);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box, { amount: 0.1 });

  return (
    <div ref={box} className="h-full w-full">
      <Canvas frameloop={inView ? "always" : "never"} dpr={[1, dpr]} camera={{ position: [0, 0.4, 9.2], fov: 34 }} gl={{ antialias: true, alpha: true }}>
        <PerformanceMonitor onDecline={() => setDpr(1)} />
        <ambientLight intensity={0.4} />
        <directionalLight position={[4, 7, 5]} intensity={2.6} />
        <directionalLight position={[-6, 2, -4]} intensity={1.4} />
        {/* Reflexos do metal gerados aqui mesmo (sem baixar HDR de fora): faixas claras que correm pelo aço */}
        <Environment resolution={128}>
          <Lightformer form="rect" intensity={4} position={[0, 5, -3]} scale={[12, 1.4, 1]} />
          <Lightformer form="rect" intensity={2.5} position={[-6, 0.5, 2]} scale={[1.2, 7, 1]} />
          <Lightformer form="rect" intensity={2} position={[6, -1, 2]} scale={[1.2, 5, 1]} />
          <Lightformer form="ring" intensity={1.5} position={[0, -3, 4]} scale={3} />
        </Environment>
        <Spear progress={progress} names={names} />
        <ContactShadows position={[0, -1.7, 0]} opacity={0.38} scale={16} blur={2.8} far={5} resolution={512} color="#0e0e0c" />
      </Canvas>
    </div>
  );
}
