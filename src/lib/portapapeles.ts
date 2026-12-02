// Copia texto al portapapeles. Devuelve false si el navegador no lo permite (por ejemplo, sin https o sin permiso).
export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}
