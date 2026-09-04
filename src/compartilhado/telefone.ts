/**
 * Utilitários para normalização e formatação de números de telefone no Brasil.
 */

/**
 * Normaliza qualquer formato de telefone brasileiro para o padrão internacional E.164 (sem o '+'):
 * - "(79) 99663-0993" -> "5579996630993"
 * - "79996630993" -> "5579996630993"
 * - "5579996630993" -> "5579996630993"
 * - "+55 (79) 99663-0993" -> "5579996630993"
 */
export function normalizarTelefoneParaE164(valor: string): string {
  let digitos = valor.replace(/\D/g, "");
  if (!digitos) return "";

  // Se o usuário digitou com 0 na frente do DDD (ex: 079996630993 -> 79996630993)
  if (digitos.startsWith("0") && (digitos.length === 11 || digitos.length === 12)) {
    digitos = digitos.slice(1);
  }

  // Se já tem o DDI 55 do Brasil e tamanho de 12 (fixo) ou 13 (celular)
  if (
    digitos.startsWith("55") &&
    (digitos.length === 12 || digitos.length === 13)
  ) {
    return digitos;
  }

  // Se tem 10 (fixo com DDD) ou 11 (celular com DDD), adiciona o DDI 55
  if (digitos.length === 10 || digitos.length === 11) {
    return `55${digitos}`;
  }

  return digitos;
}

/**
 * Formata um número para digitação visual amigável (com DDD):
 * Ex: "5579996630993" -> "(79) 99663-0993"
 * Ex: "79996630993" -> "(79) 99663-0993"
 */
export function formatarTelefoneVisual(valor: string): string {
  let digitos = valor.replace(/\D/g, "");
  if (!digitos) return "";

  // Se começa com 0 e tem 11 ou 12 dígitos, remove o 0
  if (digitos.startsWith("0") && (digitos.length === 11 || digitos.length === 12)) {
    digitos = digitos.slice(1);
  }

  // Se o usuário colou com 55 ou já está salvo no banco com 55, remove os dois primeiros dígitos para formatar com o DDD brasileiro
  if (digitos.startsWith("55") && digitos.length > 11) {
    digitos = digitos.slice(2);
  }

  digitos = digitos.slice(0, 11);
  if (digitos.length <= 2) return `(${digitos}`;
  if (digitos.length <= 6) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  if (digitos.length <= 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  }
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7, 11)}`;
}
