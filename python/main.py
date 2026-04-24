from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import requests
from supabase import create_client, Client

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# CREDENCIALES DIRECTAS
URL = "https://zezrhdblmwtlmhanodfy.supabase.co"
KEY = "sb_publishable_Qk4xQRdWd78W-yg3jwrG1w_xDmen1Da"
TWITCH_ID = "u9m7n1sodu2hslq31f84kfd7ebdelv"
TWITCH_SECRET = "wn7hol0wq2dqmbz1nvpi0e84vr5mal"

supabase: Client = create_client(URL, KEY)

def get_token():
    url = f"https://id.twitch.tv/oauth2/token?client_id={TWITCH_ID}&client_secret={TWITCH_SECRET}&grant_type=client_credentials"
    try:
        r = requests.post(url)
        return r.json().get("access_token") if r.status_code == 200 else None
    except:
        return None

@app.get("/api/buscar/{game_name}")
def search_igdb(game_name: str):
    token = get_token()
    if not token: return {"error": "Error de autenticación con Twitch"}
    
    headers = {
        'Client-ID': TWITCH_ID,
        'Authorization': f'Bearer {token}',
        'Content-Type': 'text/plain'
    }
    body = f'search "{game_name}"; fields name, cover.url, total_rating; limit 12;'
    
    try:
        res = requests.post('https://api.igdb.com/v4/games', headers=headers, data=body)
        return res.json()
    except Exception as e:
        return {"error": str(e)}

@app.post("/api/auth/registro")
async def registro(data: dict):
    try:
        res = supabase.auth.sign_up({"email": data.get("email"), "password": data.get("password")})
        return {"status": "success", "user": res.user}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/auth/login")
async def login(data: dict):
    try:
        res = supabase.auth.sign_in_with_password({"email": data.get("email"), "password": data.get("password")})
        return {"status": "success", "user": res.user}
    except Exception as e:
        raise HTTPException(status_code=401, detail="Error en login")

@app.post("/api/favoritos")
async def guardar_favorito(data: dict):
    try:
        supabase.table("games").insert({
            "name": data.get("name"),
            "image_url": data.get("image_url"),
            "user_id": data.get("user_id")
        }).execute()
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    # AQUÍ EL PUERTO 8000 OBLIGATORIO
    uvicorn.run(app, host="0.0.0.0", port=8000)