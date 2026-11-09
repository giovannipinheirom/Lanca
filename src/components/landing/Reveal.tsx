import type { ReactNode } from "react";
import { motion } from "motion/react";
import { useReducedMotion, EASE } from "../../styles/motion";

/** Seção que surge ao entrar na tela (uma vez só). Com "menos movimento", aparece direto. */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.8, ease: EASE.out, delay }}
    >
      {children}
    </motion.div>
  );
}
