// La librería trae sus tipos, pero no se resuelven con la configuración «bundler» del proyecto: se declaran los dos usados.
declare module 'dom-accessibility-api' {
  export function computeAccessibleName(root: Element): string;
  export function computeAccessibleDescription(root: Element): string;
}
