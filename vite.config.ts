import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function supabasePreconnectPlugin(supabaseUrl?: string): Plugin {
  return {
    name: "supabase-preconnect",
    transformIndexHtml(html) {
      if (!supabaseUrl) return html;
      try {
        const origin = new URL(supabaseUrl).origin;
        const tags = `    <link rel="dns-prefetch" href="${origin}" />\n    <link rel="preconnect" href="${origin}" crossorigin />\n`;
        return html.replace("</head>", `${tags}  </head>`);
      } catch {
        return html;
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react(), supabasePreconnectPlugin(env.VITE_SUPABASE_URL)],
    resolve: {
      preserveSymlinks: true,
    },
    server: {
      host: true,
      port: 5173,
    },
    build: {
      chunkSizeWarningLimit: 800,
      rollupOptions: {
        output: {
          manualChunks: {
            "vendor-react": ["react", "react-dom", "react-router-dom"],
            "vendor-supabase": ["@supabase/supabase-js"],
            "vendor-charts": ["recharts"],
            "vendor-icons": ["lucide-react"],
            "vendor-pdf": ["jspdf", "html2canvas"],
          },
        },
      },
    },
  };
});
