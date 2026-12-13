/** /auth?modo=crear opens the create-account form (the landing's «Empezar»); anything else is «Entrar». */
export function authModeFromSearch(s: { modo?: unknown }): "in" | "up" {
  return s.modo === "crear" ? "up" : "in";
}
