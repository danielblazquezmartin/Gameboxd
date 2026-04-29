import os
import requests
from dotenv import load_dotenv
from database import get_db_connection, close_db_connection

# Cargamos el .env por si acaso se ejecuta fuera de Docker
load_dotenv(dotenv_path="credenciales.env")

# --- VARIABLES DE ENTORNO ---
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
    
    # Query optimizada: traemos name, cover y el ID de IGDB
    body = f'search "{game_name}"; fields name, cover.url, total_rating; limit 12;'
    
    try:
        res = requests.post('https://api.igdb.com/v4/games', headers=headers, data=body)
        return res.json()
    except Exception as e:
        return {"error": f"Error interno en IGDB Service: {str(e)}"}

# --- NUEVA FUNCIÓN PARA XAMPP ---

def guardar_juego_en_mi_sql(usuario_id: int, juego_igdb: dict):
    """
    Toma un juego de los resultados de buscar_en_igdb y lo guarda en XAMPP.
    """
    conn = get_db_connection()
    if not conn:
        return {"error": "No se pudo conectar a MySQL"}

    try:
        cursor = conn.cursor()
        
        # 1. Limpieza de la URL de la imagen (IGDB devuelve //images...)
        raw_url = juego_igdb.get('cover', {}).get('url', '')
        cover_url = "https:" + raw_url if raw_url.startswith('//') else raw_url
        
        # 2. Insertamos el juego en la tabla juegos de XAMPP
        # Usamos INSERT IGNORE o ON DUPLICATE para no repetir juegos
        sql = """
            INSERT INTO juegos (igdb_id, titulo, cover_url, usuario_id)
            VALUES (%s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE titulo = VALUES(titulo)
        """
        
        valores = (
            juego_igdb.get('id'),     # ID de IGDB
            juego_igdb.get('name'),   # Nombre del juego
            cover_url,                # URL procesada
            usuario_id                # ID del usuario que lo guarda en su colección
        )
        
        cursor.execute(sql, valores)
        conn.commit()
        
        return {"success": True, "message": "Juego añadido a tu colección en XAMPP"}
        
    except Exception as e:
        print(f"DEBUG SQL ERROR: {e}")
        return {"error": str(e)}
    finally:
        cursor.close()
        close_db_connection(conn)
        