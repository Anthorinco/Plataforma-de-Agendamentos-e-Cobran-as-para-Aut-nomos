import "server-only";

export function novosPrecosConfigurados(): boolean {
  return Boolean(
    process.env.STRIPE_PLANO_MENSAL_PRICE_ID?.trim() &&
      process.env.STRIPE_PLANO_ANUAL_PRICE_ID?.trim(),
  );
}
