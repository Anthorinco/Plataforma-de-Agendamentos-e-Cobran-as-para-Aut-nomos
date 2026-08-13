import type {
  CodigoErroAction,
  ErroCampoDTO,
} from "@/compartilhado/contratos-action";

export class ErroAplicacao extends Error {
  constructor(
    public readonly codigo: CodigoErroAction,
    mensagem: string,
    public readonly campos: readonly ErroCampoDTO[] = [],
  ) {
    super(mensagem);
    this.name = "ErroAplicacao";
  }
}
