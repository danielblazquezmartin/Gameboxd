// frontend/lib/api.ts

export const API_URL = "http://localhost:8000/api";

export const fetcher = async (endpoint: string, options?: RequestInit) => {
  const res = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(errorData.detail || "Error en la petición");
  }

  return res.json();
};