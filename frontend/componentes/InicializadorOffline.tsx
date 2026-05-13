// Inicializa el sistema offline al cargar la app: IndexedDB, listeners de conexión y auto-sync.
// No renderiza nada visualmente.
"use client";
import { useEffect } from "react";
import { inicializarOffline } from "@/lib/api";
import { inicializarListenerConexion, iniciarSincronizacionAutomatica } from "@/lib/sincronizacion";

export default function InicializadorOffline() {
  useEffect(() => {
    inicializarOffline().catch(console.error);
    inicializarListenerConexion();
    iniciarSincronizacionAutomatica(30000);
  }, []);

  return null;
}
