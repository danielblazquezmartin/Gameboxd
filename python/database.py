import mysql.connector
from mysql.connector import Error

def get_db_connection():
    """
    Conexión optimizada para XAMPP.
    host.docker.internal apunta a tu Windows desde el contenedor.
    """
    try:
        connection = mysql.connector.connect(
            host='host.docker.internal', 
            user='root',           # Usuario por defecto de XAMPP
            password='',           # Contraseña por defecto de XAMPP (vacía)
            database='gameboxd',   # Nombre de tu base de datos
            port=3306              # El puerto por defecto de MySQL en XAMPP
        )
        return connection
    except Error as e:
        print(f"ERROR DB: No se pudo conectar a MySQL -> {e}")
        return None
def close_db_connection(connection):
    """
    Cierra la conexión a la base de datos.
    """
    if connection and connection.is_connected():
        connection.close()
            