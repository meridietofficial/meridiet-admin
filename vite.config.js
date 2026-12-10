import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      // The S3 upload endpoint used to be a Next.js API route. It now lives in
      // the small Express server under /server. Forward it during dev.
      "/api/upload-image": "http://localhost:5050",
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        // Use Sass's modern compiler API (silences the legacy-js-api warning).
        api: "modern-compiler",
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("jspdf") || id.includes("html2canvas")) {
            return "vendor-pdf";
          }
          if (id.includes("firebase") || id.includes("@firebase")) {
            return "vendor-firebase";
          }
          if (id.includes("recharts") || id.includes("d3-") || id.includes("d3/")) {
            return "vendor-charts";
          }
          if (id.includes("exceljs") || id.includes("xlsx")) {
            return "vendor-excel";
          }
          if (
            id.includes("bootstrap") ||
            id.includes("framer-motion") ||
            id.includes("react-icons")
          ) {
            return "vendor-ui";
          }
          return "vendor";
        },
      },
    },
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        ".js": "jsx",
      },
    },
  },
});
