import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Divisão do pacote (seção 14.7): cada tela é carregada sob demanda (React.lazy em App.tsx) e as
// bibliotecas grandes ficam em pedaços próprios. O 3D (three/@react-three) e o GSAP entram aqui quando
// chegarem, sempre fora do pacote inicial.
const CHUNKS: Record<string, RegExp> = {
  react: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
  supabase: /node_modules[\\/]@supabase[\\/]/,
  motion: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/,
  three: /node_modules[\\/](three|@react-three|three-stdlib)[\\/]/,
  gsap: /node_modules[\\/](gsap|@gsap|lenis)[\\/]/,
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Só o pedaço "three" (Three.js + drei, ~265 kB comprimido) passa de 500 kB, e ele é carregado sob demanda
    // na vista 3D do radar e na landing; o pacote inicial do app fica bem abaixo. Qualquer outro pedaço acima
    // deste limite volta a avisar no build.
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          for (const [name, re] of Object.entries(CHUNKS)) if (re.test(id)) return name;
        },
      },
    },
  },
});
