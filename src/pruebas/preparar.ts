// Preparación común de las pruebas. En Node no hay ventana, así que solo se aplica dentro de jsdom.
if (typeof window !== 'undefined') {
  window.scrollTo = () => undefined;
  if (!window.matchMedia) {
    window.matchMedia = ((q: string) => ({ matches: false, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
  }
  if (!('ResizeObserver' in window)) {
    (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  }
  // La consulta del asistente por voz y el portapapeles no existen en jsdom.
  if (!navigator.clipboard) Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => undefined }, configurable: true });
}
