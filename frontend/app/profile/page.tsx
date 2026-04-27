"use client";
import { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";

export default function ProfilePage() {
  const [user, setUser] = useState<any>(null);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem("user");
    if (saved) {
      const u = JSON.parse(saved);
      setUser(u);
      fetchProfile(u.id);
    }
  }, []);

  const fetchProfile = async (userId: string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/profile/${userId}`);
      const result = await res.json();
      setData(result);
    } catch (e) {
      console.error("Error cargando perfil");
    } finally {
      setLoading(false);
    }
  };

  if (!user) return <div className="p-10 text-white text-center">Debes iniciar sesión.</div>;
  if (loading) return <div className="p-10 text-white text-center text-green-500">Cargando perfil...</div>;

  return (
    <div className="p-10 bg-black min-h-screen text-white">
      <Navbar />

      <div className="max-w-4xl mx-auto">
        {/* Cabecera de Perfil */}
        <div className="flex flex-col md:flex-row items-center gap-8 mb-12 bg-zinc-900 p-8 rounded-3xl border border-zinc-800">
          <div className="relative group">
            <img 
              src={data?.profile?.avatar_url || "https://via.placeholder.com/150"} 
              className="w-32 h-32 rounded-full border-4 border-green-500 object-cover"
            />
            <button className="absolute bottom-0 right-0 bg-white text-black p-1 rounded-full text-xs font-bold">✎</button>
          </div>
          
          <div className="flex-1 text-center md:text-left">
            <h1 className="text-4xl font-black mb-2">{data?.profile?.username || user.email.split('@')[0]}</h1>
            <div className="flex justify-center md:justify-start gap-6 text-zinc-400">
              <p><b>{data?.counts?.followers}</b> seguidores</p>
              <p><b>{data?.counts?.following}</b> seguidos</p>
            </div>
          </div>

          <div className="bg-zinc-800 p-4 rounded-2xl text-center min-w-[150px]">
            <p className="text-4xl font-black text-green-500">{data?.stats?.media} ⭐</p>
            <p className="text-[10px] text-zinc-500 uppercase tracking-widest mt-1">
              Media en {data?.stats?.total} juegos
            </p>
          </div>
        </div>

        {/* Los 4 Favoritos */}
        <h3 className="text-sm font-bold text-zinc-500 uppercase tracking-[0.2em] mb-6 ml-2">Selección Favoritos</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-12">
          {[1, 2, 3, 4].map((num) => (
            <div key={num} className="aspect-[2/3] bg-zinc-900 rounded-xl border-2 border-dashed border-zinc-800 flex flex-col items-center justify-center hover:border-green-500/50 transition-all cursor-pointer overflow-hidden">
              {data?.profile?.[`fav_game_${num}`] ? (
                <img src={data.profile[`fav_game_${num}`]} className="w-full h-full object-cover" />
              ) : (
                <div className="text-zinc-700 text-3xl">+</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}