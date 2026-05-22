import React, { useEffect } from "react";
import ReactDOM from "react-dom/client";
import {
  RouterProvider,
  createRouter,
  createRootRoute,
  createRoute,
  Outlet,
  redirect,
} from "@tanstack/react-router";
import { ClerkProvider, useAuth, SignedIn, SignedOut, RedirectToSignIn } from "@clerk/clerk-react";
import Home from "./routes/index";
import Pokedex from "./routes/pokedex";
import Lobby from "./routes/lobby.$code";
import Battle from "./routes/battle.$code";
import SignInPage from "./routes/sign-in";
import SignUpPage from "./routes/sign-up";
import ShopSuccess from "./routes/shop.success";
import { setAuthToken } from "./lib/api";
import "./styles/globals.css";

const CLERK_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || "";

// Token sync: keeps the API client's token in sync with Clerk's session
function TokenSync() {
  const { getToken, isSignedIn } = useAuth();
  useEffect(() => {
    if (!isSignedIn) { setAuthToken(null); return; }
    const sync = async () => {
      const t = await getToken();
      setAuthToken(t);
    };
    sync();
    const id = setInterval(sync, 50_000);
    return () => clearInterval(id);
  }, [isSignedIn, getToken]);
  return null;
}

const rootRoute = createRootRoute({ component: () => <Outlet /> });
const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: Home });
const pokedexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/pokedex", component: Pokedex });
const lobbyRoute = createRoute({ getParentRoute: () => rootRoute, path: "/lobby/$code", component: Lobby });
const battleRoute = createRoute({ getParentRoute: () => rootRoute, path: "/battle/$code", component: Battle });
const signInRoute = createRoute({ getParentRoute: () => rootRoute, path: "/sign-in", component: SignInPage });
const signUpRoute = createRoute({ getParentRoute: () => rootRoute, path: "/sign-up", component: SignUpPage });
const shopSuccessRoute = createRoute({ getParentRoute: () => rootRoute, path: "/shop/success", component: ShopSuccess });

const routeTree = rootRoute.addChildren([
  indexRoute,
  pokedexRoute,
  lobbyRoute,
  battleRoute,
  signInRoute,
  signUpRoute,
  shopSuccessRoute,
]);

const router = createRouter({ routeTree, defaultPreload: "intent" });

declare module "@tanstack/react-router" {
  interface Register { router: typeof router; }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ClerkProvider publishableKey={CLERK_KEY} signInUrl="/sign-in" signUpUrl="/sign-up" afterSignOutUrl="/">
      <TokenSync />
      <RouterProvider router={router} />
    </ClerkProvider>
  </React.StrictMode>
);

export { lobbyRoute, battleRoute, indexRoute, pokedexRoute };
