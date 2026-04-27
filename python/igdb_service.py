import os
import requests
from dotenv import load_dotenv

# Cargamos el .env por si acaso se ejecuta fuera de Docker
load_dotenv(dotenv_path="credenciales.env")

# --- VARIABLES DE ENTORNO ---
# Extraemos los IDs que Docker inyecta desde el credenciales.env
TWITCH_ID = os.getenv("TWITCH_CLIENT_ID")
TWITCH_SECRET = os.getenv("TWITCH_CLIENT_SECRET")

def get_token():
    """Handshake con Twitch para obtener el Bearer Token"""
    if not TWITCH_ID or not TWITCH_SECRET:
        print("ERROR_LOG: Faltan credenciales de Twitch en el .env")
        return None
        
    url = f"https://id.twitch.tv/oauth2/token?client_id={TWITCH_ID}&client_secret={TWITCH_SECRET}&grant_type=client_credentials"
    try:
        r = requests.post(url)
        return r.json().get("access_token") if r.status_code == 200 else None
    except Exception as e:
        print(f"ERROR_LOG: Error de red con Twitch: {e}")
        return None

def buscar_en_igdb(game_name: str):
    """Buscador de juegos en la base de datos de IGDB"""
    token = get_token()
    if not token: 
        return {"error": "Fallo de autenticación con el proveedor de juegos"}
    
    headers = {
        'Client-ID': TWITCH_ID,
        'Authorization': f'Bearer {token}',
        'Content-Type': 'text/plain'
    }
    
    # Query optimizada para traer solo lo que necesitamos
    body = f'search "{game_name}"; fields name, cover.url, total_rating; limit 12;'
    
    try:
        res = requests.post('https://api.igdb.com/v4/games', headers=headers, data=body)
        return res.json()
    except Exception as e:
        return {"error": f"Error interno en IGDB Service: {str(e)}"}