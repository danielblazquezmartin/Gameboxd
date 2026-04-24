export class AuthValidator {
  static validar(email: string, pass: string) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) return { ok: false, msg: "Email inválido" };
    if (pass.length < 6) return { ok: false, msg: "Contraseña muy corta (mín 6)" };
    return { ok: true };
  }
}
