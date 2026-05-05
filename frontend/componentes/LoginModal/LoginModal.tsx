"use client";
import { useState, useEffect } from "react";

interface Props {
  onLogin: (user: any) => void;
}

export default function LoginModal({ onLogin }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [cargando, setCargando] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const handler = () => {
      setIsOpen(true);
      setIsLogin(true);
      setAuthError("");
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

  const ejecutarAuth = async () => {
    if (!isLogin) {
      const error = validarRegistro();
      if (error) { setAuthError(error); return; }
    }
    setCargando(true);
    try {
      const res = await fetch("http://localhost:8000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, username, mode: isLogin ? "login" : "register" }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.detail || "Error de autenticación";
        if (isLogin && msg.includes("ninguna cuenta")) {
          setIsLogin(false);
          setAuthError("No tienes cuenta. Rellena el alias y regístrate.");
        } else {
          setAuthError(msg);
        }
        return;
      }
      localStorage.setItem("user", JSON.stringify(data.user));
      setAuthError("");
      setIsOpen(false);
      onLogin(data.user);
      window.dispatchEvent(new CustomEvent("userLoggedIn"));
    } catch {
      setAuthError("Error de conexión. Inténtalo de nuevo.");
    } finally {
      setCargando(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="w-full max-w-[400px] bg-zinc-900 border border-white/10 p-8 rounded-[2.5rem] shadow-2xl mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center mb-10">
          <h1 className="text-3xl font-extrabold">
            {isLogin ? "Bienvenido" : "Crea tu cuenta"}
          </h1>
        </div>
        <div className="space-y-4">
          {!isLogin && (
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
          {authError && (
            <p className="text-red-400 text-sm text-center">{authError}</p>
          )}
          <button
            onClick={ejecutarAuth}
            className="w-full bg-green-500 text-black font-bold py-4 rounded-2xl hover:bg-green-400 transition-all"
          >
            {cargando ? "Cargando..." : isLogin ? "Entrar" : "Registrar"}
          </button>
          <button
            onClick={() => { setIsLogin(!isLogin); setAuthError(""); }}
            className="w-full text-zinc-500 text-sm mt-4"
          >
            {isLogin ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Inicia sesión"}
          </button>
        </div>
      </div>
    </div>
  );
}
