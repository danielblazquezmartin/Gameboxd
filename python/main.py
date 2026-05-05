import os
import time
import requests
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from passlib.context import CryptContext
from database import get_db_connection, close_db_connection
from dotenv import load_dotenv

load_dotenv(dotenv_path="credenciales.env")

app = FastAPI()

import logging
logging.getLogger("passlib").setLevel(logging.ERROR)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

CLIENT_ID = os.getenv("TWITCH_CLIENT_ID")
CLIENT_SECRET = os.getenv("TWITCH_CLIENT_SECRET")

# Token cache: evita una llamada HTTP a Twitch en cada request
_token_cache = {"token": None, "expires_at": 0}

def get_igdb_token():
    if not CLIENT_ID or not CLIENT_SECRET:
        print("Error: No se encontraron las credenciales en credenciales.env")
        return None
    now = time.time()
    if _token_cache["token"] and now < _token_cache["expires_at"]:
        return _token_cache["token"]
    url = f"https://id.twitch.tv/oauth2/token?client_id={CLIENT_ID}&client_secret={CLIENT_SECRET}&grant_type=client_credentials"
    try:
        res = requests.post(url, timeout=5)
        data = res.json()
        token = data.get("access_token")
        # Los tokens de Twitch duran ~60 días; refrescamos 1 hora antes de que expiren
        expires_in = data.get("expires_in", 3600)
        _token_cache["token"] = token
        _token_cache["expires_at"] = now + expires_in - 3600
        return token
    except Exception as e:
        print(f"Error de conexión con Twitch: {e}")
        return None

# --- RUTA DE BÚSQUEDA ---
@app.get("/api/games/search")
async def search_games(q: str = Query("")):
    if not q:
        return []
    
    token = get_igdb_token()
    if not token:
        raise HTTPException(status_code=500, detail="Fallo de autenticación con IGDB/Twitch")
    
    url = "https://api.igdb.com/v4/games"
    headers = {
        "Client-ID": CLIENT_ID,
        "Authorization": f"Bearer {token}",
        "Content-Type": "text/plain"
    }
    
    # Añadimos 'id' a los campos por seguridad
    body = f'search "{q}"; fields id, name, cover.url, first_release_date; where category = 0; limit 12;'
    
    try:
        response = requests.post(url, headers=headers, data=body)
        return response.json()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# --- BUSCAR POR NOMBRE EXACTO (para mapear juegos de Twitch a IGDB) ---
@app.get("/api/games/find")
async def find_game_by_name(name: str = Query("")):
    if not name:
        return []
    token = get_igdb_token()
    if not token:
        raise HTTPException(status_code=500, detail="Fallo de autenticación con IGDB")
    url = "https://api.igdb.com/v4/games"
    headers = {
        "Client-ID": CLIENT_ID,
        "Authorization": f"Bearer {token}",
        "Content-Type": "text/plain"
    }
    body = f'search "{name}"; fields id, name, cover.url; limit 10;'
    try:
        response = requests.post(url, headers=headers, data=body)
        return response.json()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Caché de traducciones en memoria: {game_id -> summary_es}
# Evita llamar a MyMemory en visitas repetidas al mismo juego
_summary_cache: dict[int, str] = {}

def traducir_es(texto: str) -> str:
    if not texto:
        return texto
    try:
        fragmento = texto[:1000]
        res = requests.get(
            "https://api.mymemory.translated.net/get",
            params={"q": fragmento, "langpair": "en|es"},
            timeout=4
        )
        traducido = res.json().get("responseData", {}).get("translatedText", "")
        if traducido and traducido.upper() != fragmento.upper():
            return traducido + (texto[1000:] if len(texto) > 1000 else "")
    except Exception:
        pass
    return texto

# --- RUTA DE DETALLE DE JUEGO ---
@app.get("/api/games/detail/{game_id}")
async def get_game_detail(game_id: int):
    token = get_igdb_token()
    if not token:
        raise HTTPException(status_code=500, detail="Fallo de autenticación con IGDB")

    url = "https://api.igdb.com/v4/games"
    headers = {
        "Client-ID": CLIENT_ID,
        "Authorization": f"Bearer {token}",
        "Content-Type": "text/plain"
    }
    body = (
        f"fields id, name, summary, first_release_date, "
        f"platforms.name, "
        f"involved_companies.company.name, involved_companies.developer, "
        f"cover.url, screenshots.url, genres.name, "
        f"aggregated_rating, aggregated_rating_count; "
        f"where id = {game_id}; limit 1;"
    )
    try:
        response = requests.post(url, headers=headers, data=body, timeout=8)
        data = response.json()
        if not data:
            raise HTTPException(status_code=404, detail="Juego no encontrado")
        juego = data[0]
        if juego.get("summary"):
            if game_id in _summary_cache:
                juego["summary"] = _summary_cache[game_id]
            else:
                traducido = traducir_es(juego["summary"])
                _summary_cache[game_id] = traducido
                juego["summary"] = traducido
        return juego
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# --- RUTA DE AUTH ---
@app.post("/api/auth/login")
async def login_or_register(data: dict):
    email = data.get("email", "").strip()
    password = data.get("password", "")
    username = data.get("username", "").strip()
    mode = data.get("mode", "login")  # "login" | "register"

    if not email or not password:
        raise HTTPException(status_code=400, detail="Email y contraseña son obligatorios")

    conn = get_db_connection()
    if not conn:
        raise HTTPException(status_code=500, detail="Error de conexión DB")

    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM usuarios WHERE email = %s", (email,))
        user = cursor.fetchone()

        if mode == "login":
            if not user:
                raise HTTPException(status_code=401, detail="No existe ninguna cuenta con este email")
            if not pwd_context.verify(password, user['password']):
                raise HTTPException(status_code=401, detail="Contraseña incorrecta")
            return {
                "status": "login",
                "user": {
                    "id": user['id'],
                    "email": user['email'],
                    "username": user['nombre_usuario'],
                    "foto_perfil": user.get('avatar') or ""
                }
            }
        else:  # register
            if user:
                raise HTTPException(status_code=400, detail="Ya existe una cuenta con ese email")
            if len(password) < 6:
                raise HTTPException(status_code=400, detail="La contraseña debe tener al menos 6 caracteres")
            final_username = username or email.split('@')[0]
            hashed_password = pwd_context.hash(password)
            try:
                cursor.execute(
                    "INSERT INTO usuarios (nombre_usuario, email, password) VALUES (%s, %s, %s)",
                    (final_username, email, hashed_password)
                )
                conn.commit()
                return {
                    "status": "register",
                    "user": {"id": cursor.lastrowid, "email": email, "username": final_username, "foto_perfil": ""}
                }
            except Exception:
                raise HTTPException(status_code=400, detail="No se pudo crear la cuenta")
    finally:
        cursor.close()
        close_db_connection(conn)