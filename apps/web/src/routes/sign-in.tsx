import { useSignIn, useAuth } from "@clerk/clerk-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Pokeball } from "../components/ui/Pokeball";

export default function SignInPage() {
  const { signIn, setActive, isLoaded } = useSignIn();
  const { isSignedIn } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // If user already has an active session, redirect home immediately.
  useEffect(() => {
    if (isSignedIn) nav({ to: "/" });
  }, [isSignedIn, nav]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isLoaded) return;
    setBusy(true);
    setError(null);
    try {
      const result = await signIn.create({ identifier: email, password });
      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });
        nav({ to: "/" });
      } else {
        setError("Se requiere un paso adicional. Intentá de nuevo.");
      }
    } catch (err: any) {
      const msg = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || "Error al iniciar sesión";
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center px-4 py-10">
      <div className="absolute inset-0 starfield" />
      <div className="absolute inset-0 bg-gradient-to-b from-pkmn-nightDeep via-pkmn-night to-[#1a1547]" />

      <div className="relative z-10 flex flex-col items-center gap-6 w-full max-w-sm">
        <div className="flex items-center gap-4 animate-floaty">
          <Pokeball className="w-10 h-10" spinning />
          <h1 className="font-pixel text-2xl text-pkmn-gold text-shadow-pixel tracking-wider">POKÉMON</h1>
          <Pokeball className="w-10 h-10" spinning />
        </div>
        <h2 className="font-pixel text-sm text-white text-shadow-pixel tracking-widest">BATTLE ROOMS</h2>

        <form onSubmit={handleSubmit} className="pixel-panel-light p-6 w-full space-y-4">
          <h3 className="font-pixel text-[13px] text-pkmn-gold text-shadow-pixel text-center mb-2">INICIAR SESIÓN</h3>

          <label className="block">
            <div className="font-pixel text-[9px] text-pkmn-gold mb-1">EMAIL</div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full bg-pkmn-frame border-2 border-black px-3 py-2 font-pixelText text-base outline-none text-pkmn-textCream focus:border-pkmn-gold"
            />
          </label>

          <label className="block">
            <div className="font-pixel text-[9px] text-pkmn-gold mb-1">CONTRASEÑA</div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full bg-pkmn-frame border-2 border-black px-3 py-2 font-pixelText text-base outline-none text-pkmn-textCream focus:border-pkmn-gold"
            />
          </label>

          {error && (
            <div className="font-pixelText text-pkmn-hpRed text-sm text-center">! {error}</div>
          )}

          <button
            type="submit"
            disabled={busy || !isLoaded}
            className="action-btn w-full bg-gradient-to-b from-orange-400 to-red-600 disabled:opacity-50 mt-2"
          >
            {busy ? "ENTRANDO..." : "ENTRAR"}
          </button>
        </form>

        <div className="font-pixel text-[9px] text-pkmn-textCream/70 text-center">
          ¿Sin cuenta?{" "}
          <Link to="/sign-up" className="text-pkmn-gold hover:text-white transition-colors">
            REGISTRARSE
          </Link>
        </div>
      </div>
    </div>
  );
}
