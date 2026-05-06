export function aviso(msg: string, tipo: "success" | "error" | "info" = "info") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("showToast", { detail: { msg, tipo } }));
}

export function avisoConfirm(msg: string): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent("showConfirm", { detail: { msg, resolve } }));
  });
}
