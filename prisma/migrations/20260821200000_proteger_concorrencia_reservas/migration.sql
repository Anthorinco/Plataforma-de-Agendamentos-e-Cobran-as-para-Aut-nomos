CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Reserva" primeira
    JOIN "Reserva" segunda
      ON primeira."perfilProfissionalId" = segunda."perfilProfissionalId"
      AND primeira."id" < segunda."id"
      AND tstzrange(primeira."inicio", primeira."fim", '[)')
          && tstzrange(segunda."inicio", segunda."fim", '[)')
    WHERE primeira."estado" IN (
      'AGUARDANDO_PAGAMENTO',
      'AGUARDANDO_CONFIRMACAO',
      'CONFIRMADA',
      'ALTERACAO_SOLICITADA'
    )
    AND segunda."estado" IN (
      'AGUARDANDO_PAGAMENTO',
      'AGUARDANDO_CONFIRMACAO',
      'CONFIRMADA',
      'ALTERACAO_SOLICITADA'
    )
  ) THEN
    RAISE EXCEPTION 'Existem reservas ativas sobrepostas; corrija-as antes de aplicar a proteção.';
  END IF;
END
$$;

ALTER TABLE "Reserva"
ADD CONSTRAINT "Reserva_sem_sobreposicao_ativa"
EXCLUDE USING GIST (
  "perfilProfissionalId" WITH =,
  tstzrange("inicio", "fim", '[)') WITH &&
)
WHERE (
  "estado" IN (
    'AGUARDANDO_PAGAMENTO',
    'AGUARDANDO_CONFIRMACAO',
    'CONFIRMADA',
    'ALTERACAO_SOLICITADA'
  )
);

CREATE FUNCTION "impedir_mutacao_historico_reserva"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'O histórico de reserva é imutável.';
END;
$$;

CREATE TRIGGER "HistoricoReserva_imutavel"
BEFORE UPDATE OR DELETE ON "HistoricoReserva"
FOR EACH ROW EXECUTE FUNCTION "impedir_mutacao_historico_reserva"();
