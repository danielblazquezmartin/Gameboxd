from supabase import create_client, Client

# --- CONFIGURACIÓN DE SUPABASE ---
# Estas credenciales permiten que el backend se comunique con tu base de datos.
# Nota: En un entorno real, estas keys deberían ir en un archivo .env por seguridad.
URL = "https://zezrhdblmwtlmhanodfy.supabase.co"
KEY = "sb_publishable_Qk4xQRdWd78W-yg3jwrG1w_xDmen1Da"

# Inicialización del cliente global que usarán los demás archivos
supabase: Client = create_client(URL, KEY)