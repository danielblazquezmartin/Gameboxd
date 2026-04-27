"use client";
import { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";

/**
 * HOME COMPONENT - Gameboxd
 * Gestión central de la experiencia de usuario: 
 * Implementa un sistema de autenticación híbrido (Login/Registro) y 
 * la visualización de la biblioteca una vez autenticado.
 */
export default function Home() {
  // --- GESTIÓN DE ESTADO GLOBAL Y UI ---
  // isLogin: Determina el modo del formulario para optimizar la UX sin cambiar de ruta.
  const [isLogin, setIsLogin] = useState(true); 
  const [user, setUser] = useState<any>(null);
  const [cargando, setCargando] = useState(false);

  // --- CAPA DE DATOS DEL FORMULARIO ---
  // Controlamos los inputs de forma local para un envío eficiente al backend.
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");

  /**
   * PERSISTENCIA DE SESIÓN:
   * Al montar el componente, recuperamos el JWT o datos de usuario del localStorage.
   * Evita que el usuario tenga que re-autenticarse tras un refresh del navegador.
   */
  useEffect(() => {
    const saved = localStorage.getItem("user");
    if (saved) {
      try {
        setUser(JSON.parse(saved));
      } catch (e) {
        console.error("Error en hidratación de sesión: Datos corruptos en localStorage");
      }
    }
  }, []);

  /**
   * MÉTODO: ejecutarAuth
   * Orquestador de peticiones al Microservicio de Auth (FastAPI).
   * Maneja tanto el flujo de 'Sign In' como el de 'Sign Up' automático.
   */
  const ejecutarAuth = async () => {
    setCargando(true);
    try {
      // Endpoint unificado en puerto 8000 (Mapeado vía Docker)
      const res = await fetch("http://localhost:8000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, username }),
      });

      const data = await res.json();

      // VALIDACIÓN DE RESPUESTA:
      // Si el status no es 2xx, extraemos el 'detail' personalizado del backend (FastAPI)
      if (!res.ok) {
        throw new Error(data.detail || "Error en el pipeline de autenticación");
      }

      // ÉXITO: Sincronizamos estado local y almacenamiento persistente
      if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
        setUser(data.user);
        
        // Hard Refresh para asegurar que todos los componentes (Navbar, etc.) 
        // lean el nuevo estado del localStorage de forma limpia.
        window.location.reload(); 
      }
    } catch (e: any) {
      // Captura de errores tanto de red (CORS, Connection Refused) como de lógica (Pass corta)
      console.error("Auth Failure:", e);
      alert("Error de validación: " + e.message); 
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white p-6 md:p-10 selection:bg-green-500/30">
      <Navbar />

      {/* CONTENEDOR PRINCIPAL:
          Implementa animaciones de entrada 'framer-motion-like' usando Tailwind puro.
      */}
      <main className="flex flex-col items-center justify-center mt-10 md:mt-20 animate-in fade-in zoom-in duration-500">
        {!user ? (
          /* CARD DE AUTENTICACIÓN (Glassmorphism Design):
             Estructura visual basada en capas: fondo translúcido + desenfoque (backdrop-blur).
          */
          <div className="w-full max-w-[400px] bg-zinc-900/50 border border-white/10 backdrop-blur-2xl p-8 rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
            
            {/* HEADLINE: Cambia dinámicamente según el modo (isLogin) */}
            <div className="text-center mb-10">
              <div className="inline-block bg-green-500/10 text-green-500 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4">
                {isLogin ? "Acceso Clientes" : "Nueva Cuenta"}
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight">
                {isLogin ? "Te echábamos de menos" : "Empieza tu colección"}
              </h1>
            </div>

            {/* INPUT STACK: Altamente visual, con transiciones en el foco (ring-2) */}
            <div className="space-y-4">
              {!isLogin && (
                <div className="relative group">
                  <input 
                    type="text" 
                    placeholder="Nombre de usuario" 
                    className="w-full bg-black/40 border border-white/5 p-4 rounded-2xl outline-none focus:ring-2 ring-green-500/40 transition-all placeholder:text-zinc-600 text-sm"
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>
              )}
              
              <input 
                type="email" 
                placeholder="Email" 
                className="w-full bg-black/40 border border-white/5 p-4 rounded-2xl outline-none focus:ring-2 ring-green-500/40 transition-all placeholder:text-zinc-600 text-sm"
                onChange={(e) => setEmail(e.target.value)}
              />
              
              <input 
                type="password" 
                placeholder="Contraseña" 
                className="w-full bg-black/40 border border-white/5 p-4 rounded-2xl outline-none focus:ring-2 ring-green-500/40 transition-all placeholder:text-zinc-600 text-sm"
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && ejecutarAuth()}
              />

              {/* CTA (Call to Action): 
                  Feedback visual mediante estados de 'disabled' y un 'Spinner' SVG para mejorar la percepción de rendimiento.
              */}
              <button 
                onClick={ejecutarAuth}
                disabled={cargando}
                className="w-full bg-green-500 hover:bg-green-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-black font-bold py-4 rounded-2xl shadow-xl shadow-green-500/10 transition-all transform active:scale-95 mt-6 flex justify-center items-center"
              >
                {cargando ? (
                  <div className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin"></div>
                ) : (
                  isLogin ? "Iniciar Sesión" : "Crear mi cuenta"
                )}
              </button>
            </div>

            {/* FOOTER TOGGLE: Permite el cambio de contexto rápido sin recarga de página */}
            <div className="mt-10 pt-6 border-t border-white/5">
              <button 
                onClick={() => setIsLogin(!isLogin)}
                className="w-full text-zinc-500 text-sm hover:text-white transition-colors"
              >
                {isLogin ? "¿No tienes cuenta? " : "¿Ya tienes cuenta? "}
                <span className="text-green-500 font-bold">{isLogin ? "Regístrate" : "Entra aquí"}</span>
              </button>
            </div>
          </div>
        ) : (
          /* VISTA POST-AUTH:
             Renderiza el Dashboard una vez que el objeto 'user' es válido.
          */
          <div className="text-center">
            <h2 className="text-5xl font-black mb-4">Bienvenido, <span className="text-green-500">Gamer.</span></h2>
            <p className="text-zinc-400 text-lg">Tu biblioteca centralizada de videojuegos está lista.</p>
          </div>
        )}
      </main>
    </div>
  );
}