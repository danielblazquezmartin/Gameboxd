// frontend/lib/api.ts

export const API_URL = "/api";

export const normCover = (url: string | null | undefined): string => {
  if (!url) return "";
  const full = url.startsWith("//") ? "https:" + url : url;
  return full.replace("t_thumb", "t_cover_big");
};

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