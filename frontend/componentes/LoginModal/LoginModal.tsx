// Modal de login y registro.
// Se abre escuchando el evento global 'openLogin' (disparado desde la navbar o cualquier componente).
// En modo login, si el email no existe en la base de datos ofrece automáticamente cambiar a registro.
// Al completar, guarda el usuario en localStorage y notifica al padre vía onLogin().
// Soporta login offline con credenciales de demo.
"use client";
import { useState, useEffect } from "react";
import { CREDENCIALES_DEMO } from "@/lib/datos-demo";
import { hayConexion } from "@/lib/sincronizacion";
import "./LoginModal.css";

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
    <div className="fondo-login" onClick={() => setAbierto(false)}>

      {/* ── Tarjeta central; stopPropagation evita cerrar al clicar dentro ── */}
      <div className="tarjeta-login" onClick={(e) => e.stopPropagation()}>

        {/* ── Título: cambia según el modo activo ── */}
        <div className="cabecera-login">
          <h1 className="titulo-login">
            {modoLogin ? "Bienvenido" : "Crea tu cuenta"}
          </h1>
        </div>

        {/* ── Campos del formulario ── */}
        <div className="campos-login">

          {/* Campo de alias solo visible en modo registro */}
          {!modoLogin && (
            <input
              type="text"
              placeholder="Alias"
              className="campo-login"
              onChange={(e) => setUsername(e.target.value)}
            />
          )}

          <input
            type="email"
            placeholder="Email"
            className="campo-login"
            onChange={(e) => setEmail(e.target.value)}
          />

          <input
            type="password"
            placeholder="Contraseña"
            className="campo-login"
            onChange={(e) => setPassword(e.target.value)}
          />

          {/* Mensaje de error de autenticación o validación */}
          {errorAuth && (
            <p className="error-login">{errorAuth}</p>
          )}

          {/* Botón principal: "Entrar" en login, "Registrar" en registro */}
          <button onClick={autenticar} className="btn-login">
            {cargando ? "Cargando..." : modoLogin ? "Entrar" : "Registrar"}
          </button>

          {/* Enlace para alternar entre login y registro */}
          <button
            onClick={() => { setModoLogin(!modoLogin); setErrorAuth(""); }}
            className="btn-cambiar-modo"
          >
            {modoLogin ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Inicia sesión"}
          </button>

        </div>
      </div>
    </div>
  );
}
