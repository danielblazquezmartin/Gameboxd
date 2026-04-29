import os
import requests
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from passlib.context import CryptContext
from database import get_db_connection, close_db_connection
from dotenv import load_dotenv

# 1. FORZAMOS la carga del archivo con su nombre real
load_dotenv(dotenv_path="credenciales.env")

app = FastAPI()

# Parche para el error de bcrypt
import logging
logging.getLogger("passlib").setLevel(logging.ERROR)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- CONFIGURACIÓN DE CREDENCIALES (Ajustado a tu .env) ---
# Cambiamos los nombres para que coincidan con tu archivo credenciales.env
CLIENT_ID = os.getenv("TWITCH_CLIENT_ID")
CLIENT_SECRET = os.getenv("TWITCH_CLIENT_SECRET")

# --- FUNCIÓN PARA OBTENER TOKEN DE IGDB ---
def get_igdb_token():
    if not CLIENT_ID or not CLIENT_SECRET:
        print("❌ Error: No se encontraron las credenciales en credenciales.env")
        return None
        
    url = f"https://id.twitch.tv/oauth2/token?client_id={CLIENT_ID}&client_secret={CLIENT_SECRET}&grant_type=client_credentials"
    try:
        res = requests.post(url)
        return res.json().get("access_token")
    except Exception as e:
        print(f"❌ Error de conexión con Twitch: {e}")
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
    body = f'search "{q}"; fields id, name, cover.url, first_release_date; limit 12;'
    
    try:
        response = requests.post(url, headers=headers, data=body)
        return response.json()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# --- RUTA DE AUTH ---
@app.post("/api/auth/login")
async def login_or_register(data: dict):
    email = data.get("email")
    password = data.get("password")
    username = data.get("username")
    
    conn = get_db_connection()
    if not conn:
        raise HTTPException(status_code=500, detail="Error de conexión DB")
    
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM usuarios WHERE email = %s", (email,))
        user = cursor.fetchone()

        if user:
            if pwd_context.verify(password, user['password']):
                return {
                    "status": "login", 
                    "user": {
                        "id": user['id'], 
                        "email": user['email'], 
                        "username": user['nombre_usuario']
                    }
                }
            else:
                raise HTTPException(status_code=401, detail="Contraseña incorrecta")

        hashed_password = pwd_context.hash(password)
        try:
            sql = "INSERT INTO usuarios (nombre_usuario, email, password) VALUES (%s, %s, %s)"
            final_username = username or email.split('@')[0]
            cursor.execute(sql, (final_username, email, hashed_password))
            conn.commit()
            
            return {
                "status": "register", 
                "user": {"id": cursor.lastrowid, "email": email, "username": final_username}
            }
        except Exception as e:
            raise HTTPException(status_code=400, detail="El usuario o email ya existen")

    finally:
        cursor.close()
        close_db_connection(conn)