# 1. Usa Python 3.9 como base
FROM python:3.9

# 2. Crea la carpeta de trabajo dentro del contenedor
WORKDIR /app

# 3. Copia solo los requisitos primero (para optimizar la caché de Docker)
COPY requirements.txt .

# 4. Instala las librerías (FastAPI, Supabase, etc.)
RUN pip install -r requirements.txt

# 5. ¡CLAVE! Copia todos los archivos (.py) al contenedor
# Esto incluye main.py, database.py e igdb_service.py
COPY . .

# 6. Lanza el servidor. 
# "main:app" le dice que busque el objeto 'app' dentro de 'main.py'
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]