import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: "/tinh-tao/",
  plugins: [react(), tailwindcss()],
  build: { chunkSizeWarningLimit: 700 },
});
