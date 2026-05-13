// Modal de login y registro.
// Se abre escuchando el evento global 'openLogin' (disparado desde la navbar o cualquier componente).
// En modo login, si el email no existe en la base de datos ofrece automáticamente cambiar a registro.
// Al completar, guarda el usuario en localStorage y notifica al padre vía onLogin().
// Soporta login offline con credenciales de demo.
"use client";
import { useState, useEffect } from "react";
import { CREDENCIALES_DEMO } from "@/lib/datos-demo";
import { hayConexion } from "@/lib/sincronizacion";

interface Props {
  onLogin: (user: any) => void;
}

export default function LoginModal({ onLogin }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [modoLogin, setModoLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [cargando, setCargando] = useState(false);
  const [errorAuth, setErrorAuth] = useState("");

  useEffect(() => {
    const handler = () => {
      setAbierto(true);
      setModoLogin(true);
      setErrorAuth("");
    };
    window.addEventListener("openLogin", handler);
    return () => window.removeEventListener("openLogin", handler);
  }, []);

  const validarRegistro = (): string | null => {
    if (!email.includes("@")) return "Introduce un email válido con @";
    if (password.length < 6) return "La contraseña debe tener al menos 6 caracteres";
    if (!/[A-Z]/.test(password)) return "La contraseña debe tener al menos una letra mayúscula";
    if (!/[^a-zA-Z0-9]/.test(password)) return "La contraseña debe tener al menos un símbolo (!@#$...)";
    return null;
  };

  const autenticar = async () => {
    if (!email.trim() || !password) {
      setErrorAuth("Por favor, rellena todos los campos.");
      return;
    }
    if (!modoLogin) {
      const error = validarRegistro();
      if (error) { setErrorAuth(error); return; }
    }
    setCargando(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, username, mode: modoLogin ? "login" : "register" }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.detail || "Error de autenticación";
        // Si el email no existe en modo login, se ofrece pasar automáticamente a registro
        if (modoLogin && msg.includes("ninguna cuenta")) {
          setModoLogin(false);
          setErrorAuth("No tienes cuenta. Rellena el alias y regístrate.");
        } else {
          setErrorAuth(msg);
        }
        return;
      }
      localStorage.setItem("user", JSON.stringify(data.user));
      setErrorAuth("");
      setAbierto(false);
      onLogin(data.user);
      window.dispatchEvent(new CustomEvent("userLoggedIn"));
    } catch (error) {
      // Si no hay conexión, intentar con credenciales de demo
      if (!hayConexion() && modoLogin) {
        const demo = CREDENCIALES_DEMO[email as keyof typeof CREDENCIALES_DEMO];
        if (demo && demo.password === password) {
          localStorage.setItem("user", JSON.stringify(demo.user));
          localStorage.setItem("offline_mode", "true");
          setErrorAuth("");
          setAbierto(false);
          onLogin(demo.user);
          window.dispatchEvent(new CustomEvent("userLoggedIn"));
          return;
        }
        setErrorAuth("Credenciales inválidas. Prueba con las credenciales de demo en modo offline.");
      } else {
        setErrorAuth("Error de conexión. Inténtalo de nuevo.");
      }
    } finally {
      setCargando(false);
    }
  };

  if (!abierto) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center"
      onClick={() => setAbierto(false)}
    >
      <div
        className="w-full max-w-[400px] bg-zinc-900 border border-white/10 p-8 rounded-[2.5rem] shadow-2xl mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center mb-10">
          <h1 className="text-3xl font-extrabold">
            {modoLogin ? "Bienvenido" : "Crea tu cuenta"}
          </h1>
        </div>
        <div className="space-y-4">
          {!modoLogin && (
            <input
              type="text"
              placeholder="Alias"
              className="w-full bg-black/40 border border-white/5 p-4 rounded-2xl outline-none focus:ring-2 ring-green-500/40"
              onChange={(e) => setUsername(e.target.value)}
            />
          )}
          <input
            type="email"
            placeholder="Email"
            className="w-full bg-black/40 border border-white/5 p-4 rounded-2xl outline-none focus:ring-2 ring-green-500/40"
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            placeholder="Contraseña"
            className="w-full bg-black/40 border border-white/5 p-4 rounded-2xl outline-none focus:ring-2 ring-green-500/40"
            onChange={(e) => setPassword(e.target.value)}
          />
          {errorAuth && (
            <p className="text-red-400 text-sm text-center">{errorAuth}</p>
          )}
          <button
            onClick={autenticar}
            className="w-full bg-green-500 text-black font-bold py-4 rounded-2xl hover:bg-green-400 transition-all"
          >
            {cargando ? "Cargando..." : modoLogin ? "Entrar" : "Registrar"}
          </button>
          <button
            onClick={() => { setModoLogin(!modoLogin); setErrorAuth(""); }}
            className="w-full text-zinc-500 text-sm mt-4"
          >
            {modoLogin ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Inicia sesión"}
          </button>
        </div>
      </div>
    </div>
  );
}
