import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { useInView } from "motion/react";
import * as THREE from "three";

// "A lança forjada" (seções 12.3 e 13.1-1): alumínio claro acetinado, ponta espelhada e anéis grafite (clara para
// não brigar com o título escuro que fica por cima dela, 10/11/2026). Ela entra
// voando e girando no próprio eixo, assenta inclinada e segue girando devagar, com sombra no chão.
// Com o scroll ela é LANÇADA (pedido de 09/11/2026, no lugar de se abrir em peças): recua um pouco, dispara ao longo
// do próprio eixo girando cada vez mais rápido, com rastro de velocidade, e some da tela.
// Orçamento (12.6): só desenha enquanto o herói está na tela; DPR até 1,5 e cai se o FPS cair.

const PIECES = 9;
const LEN = 1.05; // comprimento de cada segmento do cabo
const GAP = 0.74; // as peças ficam encostadas, formando um cabo só
const INTRO = 1.6; // segundos da entrada
const HALF = (PIECES * LEN * GAP) / 2;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 4);
const easeInOut = (t: number) => { const x = clamp01(t); return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; };

function Spear({ progress }: { progress: MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null); // posição e inclinação de repouso
  const flight = useRef<THREE.Group>(null); // o voo: anda ao longo do eixo da própria lança
  const spin = useRef<THREE.Group>(null); // giro no próprio eixo
  const trail = useRef<THREE.Group>(null);
  const start = useRef<number | null>(null);
  const [gone, setGone] = useState(false);

  const steel = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#d4d5d9", metalness: 0.9, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.3 }), []);
  const ring = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8e8e93", metalness: 0.7, roughness: 0.3 }), []);
  const blade = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#ececf0", metalness: 1, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 }), []);
  const streak = useMemo(() => new THREE.MeshBasicMaterial({ color: "#1d1d1f", transparent: true, opacity: 0, depthWrite: false }), []);
  useEffect(() => () => { steel.dispose(); ring.dispose(); blade.dispose(); streak.dispose(); }, [steel, ring, blade, streak]);

  useFrame((state) => {
    const now = state.clock.elapsedTime;
    if (start.current === null) start.current = now;
    const t = now - start.current;
    const intro = easeOut(t / INTRO);

    const p = progress.current; // 0 = parada na hero, 1 = já foi lançada
    const windup = easeInOut(p / 0.22); // recua, como quem prepara o braço
    const k = clamp01((p - 0.22) / 0.6); // o arremesso
    const thrown = k * k * k; // acelera

    // Em tela estreita a lança (≈ 10 unidades) não cabe inteira: encolhe junto com a largura visível
    const fit = Math.min(1, state.viewport.width / 10.5);
    if (group.current) {
      const fly = 1 - intro; // entrada: vem de cima e da direita e assenta
      group.current.position.set(9 * fly - 1.3 * fit, 3.2 * fly + Math.sin(t * 0.9) * 0.06 * intro * (1 - windup), -2 * fly);
      group.current.rotation.z = 0.16 + 0.35 * fly + 0.06 * windup; // ergue um pouco a ponta antes de soltar
      group.current.rotation.y = -0.3 + Math.sin(t * 0.35) * 0.06 * (1 - windup);
      group.current.scale.setScalar(1.2 * fit);
    }
    if (flight.current) {
      flight.current.position.x = -0.9 * windup + 34 * thrown; // recua e dispara ao longo do eixo
      // Trajetória quase reta: compensa a inclinação para a ponta não subir para fora do quadro
      flight.current.position.y = 0.45 * Math.sin(Math.PI * k) - 6.5 * thrown;
    }
    // Giro: rápido na chegada, devagar parada e cada vez mais rápido no voo
    if (spin.current) spin.current.rotation.x = 14 * (1 - intro) + t * 0.45 + 40 * thrown;

    // Rastro de velocidade: cresce no começo do voo e some no fim
    if (trail.current) {
      const s = Math.sin(Math.PI * clamp01(k * 1.6));
      streak.opacity = 0.22 * s;
      trail.current.scale.x = Math.max(0.001, s * 7);
      trail.current.visible = s > 0.01;
    }
    const isGone = k >= 0.999;
    if (isGone !== gone) setGone(isGone);
  });

  return (
    <group ref={group}>
      <group ref={flight} visible={!gone}>
        <group ref={spin}>
          {Array.from({ length: PIECES }, (_, i) => (
            <group key={i} position={[(i * LEN - (PIECES * LEN) / 2 + LEN / 2) * GAP, 0, 0]} scale={GAP}>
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
            </group>
          ))}
        </group>
        {/* Rastro: três riscos finos atrás do cabo, ancorados no fim da lança */}
        <group ref={trail} position={[-HALF - 0.3, 0, 0]} visible={false}>
          {[[0, 0], [0.18, 0.12], [-0.16, -0.1]].map(([y, z], i) => (
            <mesh key={i} position={[-0.5, y, z]} rotation={[0, 0, Math.PI / 2]} material={streak}>
              <cylinderGeometry args={[0.012, 0.012, 1, 6]} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

export default function SpearHero({ progress }: { progress: MutableRefObject<number> }) {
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
        <Spear progress={progress} />
        <ContactShadows position={[0, -1.7, 0]} opacity={0.2} scale={16} blur={2.8} far={5} resolution={512} color="#1d1d1f" />
      </Canvas>
    </div>
  );
}
