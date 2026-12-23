import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import http from "node:http";
import { createServer } from "./api/index";

const API_PORT = 8081;

export default defineConfig({
  server: {
    host: "::",
    port: 8080,
    proxy: { "/api": { target: `http://localhost:${API_PORT}`, changeOrigin: true, secure: false } },
    fs: { allow: ["."], deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**"] },
  },
  build: { outDir: "dist" },
  plugins: [react(), expressPlugin()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./client"), "@shared": path.resolve(import.meta.dirname, "./shared") } },
});

/**
 * Vite builds the new dev server before closing the old one when api/index.ts changes, so the previous API listener
 * must be closed first or :8081 is still taken. The handle lives on globalThis because the reloaded config is a fresh module.
 */
const devApi = globalThis as typeof globalThis & { __gpDevApiServer?: http.Server };

function expressPlugin(): Plugin {
  return {
    name: "express-plugin",
    apply: "serve",
    async configureServer() {
      const prev = devApi.__gpDevApiServer;
      if (prev?.listening) {
        await new Promise<void>((resolve) => {
          prev.close(() => resolve());
          prev.closeAllConnections();
        });
      }
      const server = http.createServer(createServer());
      // Outlive the proxy's idle sockets (Node's 5s default caused random ECONNRESET in the browser).
      server.keepAliveTimeout = 65_000;
      server.headersTimeout = 66_000;
      devApi.__gpDevApiServer = server;
      server.on("error", (e) => console.error(`❌ Express API failed to start on :${API_PORT}:`, e.message));
      server.listen(API_PORT, () => console.log(`✅ Express API → http://localhost:${API_PORT}`));
    },
  };
}
