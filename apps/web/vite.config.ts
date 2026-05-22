import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => {
  const publicEnv = loadEnv(mode, process.cwd(), "PUBLIC_");
  const viteEnv = loadEnv(mode, process.cwd(), "VITE_");
  // Also look for keys in the monorepo root .env
  const rootPublic = loadEnv(mode, "../../", "PUBLIC_");
  const rootVite = loadEnv(mode, "../../", "VITE_");

  return {
    plugins: [react(), tsconfigPaths()],
    define: {
      "import.meta.env.PUBLIC_API_URL": JSON.stringify(
        publicEnv.PUBLIC_API_URL || rootPublic.PUBLIC_API_URL || "http://localhost:3001"
      ),
      "import.meta.env.PUBLIC_WS_URL": JSON.stringify(
        publicEnv.PUBLIC_WS_URL || rootPublic.PUBLIC_WS_URL || "ws://localhost:3001"
      ),
      "import.meta.env.VITE_CLERK_PUBLISHABLE_KEY": JSON.stringify(
        viteEnv.VITE_CLERK_PUBLISHABLE_KEY || rootVite.VITE_CLERK_PUBLISHABLE_KEY || ""
      ),
      "import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY": JSON.stringify(
        viteEnv.VITE_STRIPE_PUBLISHABLE_KEY || rootVite.VITE_STRIPE_PUBLISHABLE_KEY || ""
      ),
    },
  };
});
