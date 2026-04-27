@app.post("/api/auth/login")
async def login_or_register(data: dict):
    """
    Loguea si existe, registra si no.
    Capturamos el error exacto para no ir a ciegas.
    """
    email = data.get("email")
    password = data.get("password")
    username = data.get("username")
    
    try:
        # 1. Intentamos Login
        res = supabase.auth.sign_in_with_password({"email": email, "password": password})
        return {"status": "login", "user": res.user}
    except Exception as login_error:
        # 2. Si falla el login, intentamos registro
        try:
            res = supabase.auth.sign_up({"email": email, "password": password})
            
            if res.user:
                # Insertamos en la tabla profiles
                supabase.table("profiles").insert({
                    "id": res.user.id, 
                    "username": username or email.split('@')[0]
                }).execute()
                return {"status": "register", "user": res.user}
            
            # Si res.user es None, algo raro pasó
            raise HTTPException(status_code=400, detail="Error al crear el usuario en Supabase")

        except Exception as signup_error:
            # --- AQUÍ ESTÁ EL TRUCO ---
            # Imprimimos en la consola de Docker el error real
            print(f"DEBUG SIGNUP ERROR: {str(signup_error)}")
            
            # Enviamos el error real al frontend (ej: 'Password should be at least 6 characters')
            error_msg = str(signup_error)
            if "weak_password" in error_msg:
                error_msg = "La contraseña debe tener al menos 6 caracteres"
            
            raise HTTPException(status_code=400, detail=error_msg)