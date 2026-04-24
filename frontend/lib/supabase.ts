import { createClient } from "@supabase/supabase-js";

// Credenciales validadas de tu proyecto zezhdblmwtlmhanodfy
const SUPABASE_URL = "https://zezhdblmwtlmhanodfy.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InplenJoZGJsbXd0bG1oYW5vZGZ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcwMjUyOTcsImV4cCI6MjA5MjYwMTI5N30.0jMwm9vFIl7n_1QEgg087Gbg_P2biByXMxoW_JqlNak";

// Creamos el cliente con una configuración de persistencia estándar
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true, // Esto ayuda a que el login se mantenga al recargar
    autoRefreshToken: true,
  },
});