CREATE OR REPLACE FUNCTION "impedir_mutacao_historico_reserva"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('app.permitir_exclusao_historico', true) = 'true' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'O histórico de reserva é imutável.';
END;
$$;
