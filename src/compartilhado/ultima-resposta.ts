export type ControleUltimaResposta = Readonly<{
  iniciar: () => (aplicar: () => void) => boolean;
}>;

export function criarControleUltimaResposta(): ControleUltimaResposta {
  let versaoAtual = 0;

  return {
    iniciar() {
      const versaoDaConsulta = ++versaoAtual;
      return (aplicar) => {
        if (versaoDaConsulta !== versaoAtual) return false;
        aplicar();
        return true;
      };
    },
  };
}
