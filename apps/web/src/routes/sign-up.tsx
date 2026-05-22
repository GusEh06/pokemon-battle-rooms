import { useSignUp } from "@clerk/clerk-react";
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@clerk/clerk-react";
import { useEffect } from "react";
import { Pokeball } from "../components/ui/Pokeball";

export default function SignUpPage() {
  const { signUp, setActive, isLoaded } = useSignUp();
  const { isSignedIn } = useAuth();
  const nav = useNavigate();

  // Redirect home if already signed in
  useEffect(() => {
    if (isSignedIn) nav({ to: "/" });
  }, [isSignedIn, nav]);

  const [step, setStep] = useState<"form" | "verify" | "missing">("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [debug, setDebug] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);

  /**
   * Inspect signUp object after any mutation. Returns true if sign-up is now
   * "complete" and an active session was set. Returns false otherwise and
   * updates UI state (step / missing fields / debug) accordingly.
   */
  async function finalizeIfReady(): Promise<boolean> {
    if (!signUp) return false;
    const status = signUp.status;
    const missingFields = (signUp.missingFields ?? []) as string[];
    const unverified = (signUp.unverifiedFields ?? []) as string[];
    setDebug(
      `status=${status} | missing=[${missingFields.join(",")}] | unverified=[${unverified.join(",")}]`,
    );

    if (status === "complete" && signUp.createdSessionId) {
      await setActive({ session: signUp.createdSessionId });
      nav({ to: "/" });
      return true;
    }

    // If email still unverified -> go to verify step
    if (unverified.includes("email_address")) {
      setStep("verify");
      return false;
    }

    // Email verified but other fields required
    if (missingFields.length > 0) {
      setMissing(missingFields);
      setStep("missing");
      return false;
    }

    // No missing fields, not complete -> unexpected
    setError(`Estado inesperado: ${status}. Revisá la configuración de Clerk.`);
    return false;
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!isLoaded) return;
    setBusy(true);
    setError(null);
    try {
      await signUp.create({
        emailAddress: email,
        password,
        ...(username ? { username } : {}),
      });
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      await finalizeIfReady();
    } catch (err: any) {
      const msg = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || "Error al registrarse";
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!isLoaded) return;
    setBusy(true);
    setError(null);
    try {
      // Skip attempt if email already verified (avoids 400)
      const alreadyVerified =
        signUp.verifications?.emailAddress?.status === "verified" ||
        !(signUp.unverifiedFields ?? []).includes("email_address");

      if (!alreadyVerified) {
        await signUp.attemptEmailAddressVerification({ code });
      }
      await finalizeIfReady();
    } catch (err: any) {
      const msg = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || "Código incorrecto";
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleMissingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isLoaded) return;
    setBusy(true);
    setError(null);
    try {
      const payload: Record<string, string> = {};
      if (missing.includes("username") && username) payload.username = username;
      if (missing.includes("first_name") && firstName) payload.firstName = firstName;
      if (missing.includes("last_name") && lastName) payload.lastName = lastName;
      await signUp.update(payload);
      await finalizeIfReady();
    } catch (err: any) {
      const msg = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || "Error al actualizar";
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

        {step === "form" && (
          <form onSubmit={handleRegister} className="pixel-panel-light p-6 w-full space-y-4">
            <h3 className="font-pixel text-[13px] text-pkmn-gold text-shadow-pixel text-center mb-2">NUEVO ENTRENADOR</h3>

            <div id="clerk-captcha" />

            <label className="block">
              <div className="font-pixel text-[9px] text-pkmn-gold mb-1">NOMBRE DE ENTRENADOR</div>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={20}
                autoComplete="username"
                placeholder="opcional"
                className="w-full bg-pkmn-frame border-2 border-black px-3 py-2 font-pixelText text-base outline-none text-pkmn-textCream focus:border-pkmn-gold placeholder:text-pkmn-textCream/30"
              />
            </label>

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
                minLength={8}
                autoComplete="new-password"
                className="w-full bg-pkmn-frame border-2 border-black px-3 py-2 font-pixelText text-base outline-none text-pkmn-textCream focus:border-pkmn-gold"
              />
            </label>

            {error && <div className="font-pixelText text-pkmn-hpRed text-sm text-center">! {error}</div>}
            {debug && <div className="font-pixel text-[8px] text-pkmn-textCream/40 text-center break-all">{debug}</div>}

            <button
              type="submit"
              disabled={busy || !isLoaded}
              className="action-btn w-full bg-gradient-to-b from-emerald-400 to-green-600 disabled:opacity-50 mt-2"
            >
              {busy ? "REGISTRANDO..." : "REGISTRARSE"}
            </button>
          </form>
        )}

        {step === "verify" && (
          <form onSubmit={handleVerify} className="pixel-panel-light p-6 w-full space-y-4">
            <h3 className="font-pixel text-[13px] text-pkmn-gold text-shadow-pixel text-center mb-2">VERIFICAR EMAIL</h3>
            <p className="font-pixelText text-pkmn-textCream/70 text-sm text-center">
              Enviamos un código a<br />
              <span className="text-pkmn-gold">{email}</span>
            </p>

            <label className="block">
              <div className="font-pixel text-[9px] text-pkmn-gold mb-1">CÓDIGO</div>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                required
                maxLength={6}
                placeholder="000000"
                className="w-full bg-pkmn-frame border-2 border-black px-3 py-2 font-pixel text-xl tracking-[0.5em] text-center outline-none text-pkmn-textCream focus:border-pkmn-gold"
              />
            </label>

            {error && <div className="font-pixelText text-pkmn-hpRed text-sm text-center">! {error}</div>}
            {debug && <div className="font-pixel text-[8px] text-pkmn-textCream/40 text-center break-all">{debug}</div>}

            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="action-btn w-full bg-gradient-to-b from-emerald-400 to-green-600 disabled:opacity-50"
            >
              {busy ? "VERIFICANDO..." : "CONFIRMAR"}
            </button>

            <button
              type="button"
              onClick={() => setStep("form")}
              className="w-full font-pixel text-[9px] text-pkmn-textCream/50 hover:text-pkmn-gold transition-colors"
            >
              ‹ Volver
            </button>
          </form>
        )}

        {step === "missing" && (
          <form onSubmit={handleMissingSubmit} className="pixel-panel-light p-6 w-full space-y-4">
            <h3 className="font-pixel text-[13px] text-pkmn-gold text-shadow-pixel text-center mb-2">CASI LISTO</h3>
            <p className="font-pixelText text-pkmn-textCream/70 text-sm text-center">
              Tu instancia de Clerk requiere estos campos adicionales:
            </p>

            {missing.includes("username") && (
              <label className="block">
                <div className="font-pixel text-[9px] text-pkmn-gold mb-1">USERNAME</div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  maxLength={20}
                  className="w-full bg-pkmn-frame border-2 border-black px-3 py-2 font-pixelText text-base outline-none text-pkmn-textCream focus:border-pkmn-gold"
                />
              </label>
            )}

            {missing.includes("first_name") && (
              <label className="block">
                <div className="font-pixel text-[9px] text-pkmn-gold mb-1">NOMBRE</div>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  className="w-full bg-pkmn-frame border-2 border-black px-3 py-2 font-pixelText text-base outline-none text-pkmn-textCream focus:border-pkmn-gold"
                />
              </label>
            )}

            {missing.includes("last_name") && (
              <label className="block">
                <div className="font-pixel text-[9px] text-pkmn-gold mb-1">APELLIDO</div>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                  className="w-full bg-pkmn-frame border-2 border-black px-3 py-2 font-pixelText text-base outline-none text-pkmn-textCream focus:border-pkmn-gold"
                />
              </label>
            )}

            {/* Campos no soportados explícitamente */}
            {missing.filter((f) => !["username", "first_name", "last_name"].includes(f)).length > 0 && (
              <div className="font-pixelText text-pkmn-hpRed text-sm text-center">
                Campos sin soporte: {missing.filter((f) => !["username", "first_name", "last_name"].includes(f)).join(", ")}.
                <br />
                Desactivá esos requeridos en el dashboard de Clerk.
              </div>
            )}

            {error && <div className="font-pixelText text-pkmn-hpRed text-sm text-center">! {error}</div>}
            {debug && <div className="font-pixel text-[8px] text-pkmn-textCream/40 text-center break-all">{debug}</div>}

            <button
              type="submit"
              disabled={busy}
              className="action-btn w-full bg-gradient-to-b from-emerald-400 to-green-600 disabled:opacity-50"
            >
              {busy ? "GUARDANDO..." : "COMPLETAR REGISTRO"}
            </button>
          </form>
        )}

        <div className="font-pixel text-[9px] text-pkmn-textCream/70 text-center">
          ¿Ya tenés cuenta?{" "}
          <Link to="/sign-in" className="text-pkmn-gold hover:text-white transition-colors">
            INICIAR SESIÓN
          </Link>
        </div>
      </div>
    </div>
  );
}
