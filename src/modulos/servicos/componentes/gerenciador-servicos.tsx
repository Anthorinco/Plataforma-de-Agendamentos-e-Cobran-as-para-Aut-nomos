"use client";

import {
  Clock3Icon,
  HelpCircleIcon,
  LoaderCircleIcon,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  WalletCardsIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import type { ErroActionDTO } from "@/compartilhado/contratos-action";
import { converterErrosPorCampo } from "@/compartilhado/erros-formulario";
import { formatarDinheiro, formatarDuracao } from "@/compartilhado/formatacao";
import { EstadoVazio } from "@/componentes/estado-conteudo";
import { Badge } from "@/componentes/ui/badge";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/componentes/ui/dialog";
import { Input } from "@/componentes/ui/input";
import { Label } from "@/componentes/ui/label";
import { Switch } from "@/componentes/ui/switch";
import { Textarea } from "@/componentes/ui/textarea";
import { converterReaisParaCentavos } from "@/modulos/servicos";
import {
  alterarStatusServicoAction,
  salvarServicoAction,
} from "@/modulos/servicos/acoes";
import type {
  RegraCobranca,
  SalvarServicoInput,
  ServicoDTO,
  TipoLocal,
} from "@/modulos/servicos/contratos";

const cobranca: Readonly<Record<RegraCobranca, string>> = {
  PRESENCIAL: "Pagamento presencial",
  SINAL: "Sinal antecipado via Pix",
  INTEGRAL_ANTECIPADO: "100% antecipado",
};

const local: Readonly<Record<TipoLocal, string>> = {
  ENDERECO_FIXO: "No meu endereço / estúdio",
  DOMICILIO_CLIENTE: "A domicílio (vou até o cliente)",
  LOCAL_COMBINADO: "Local a combinar",
};

export function GerenciadorServicos({
  iniciais,
  somenteLeitura,
}: Readonly<{ iniciais: readonly ServicoDTO[]; somenteLeitura: boolean }>) {
  const [servicos, setServicos] = useState(iniciais);
  const [selecionado, setSelecionado] = useState<ServicoDTO | null>(null);
  const [aberto, setAberto] = useState(false);
  const [formularioAlterado, setFormularioAlterado] = useState(false);
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);
  const [servicosPendentes, setServicosPendentes] = useState<
    ReadonlySet<string>
  >(new Set());

  async function alterar(servico: ServicoDTO, ativo: boolean) {
    setServicosPendentes((atuais) => new Set(atuais).add(servico.id));
    try {
      const resultado = await alterarStatusServicoAction({
        servicoId: servico.id,
        ativo,
      });
      if (!resultado.sucesso) {
        toast.error(resultado.erro.mensagem);
        return;
      }
      setServicos((atuais) =>
        atuais.map((item) =>
          item.id === resultado.dados.id ? resultado.dados : item,
        ),
      );
      toast.success(
        ativo
          ? "Serviço ativado! Ele já aparece na sua página de agendamentos."
          : "Serviço pausado. Ele não será exibido para novos clientes.",
      );
    } catch {
      toast.error("Não foi possível alterar o serviço. Tente novamente.");
    } finally {
      setServicosPendentes((atuais) => {
        const proximos = new Set(atuais);
        proximos.delete(servico.id);
        return proximos;
      });
    }
  }

  function abrirFormulario(servico: ServicoDTO | null) {
    setSelecionado(servico);
    setFormularioAlterado(false);
    setAberto(true);
  }

  function alterarAbertura(novoEstado: boolean) {
    if (!novoEstado && formularioAlterado) {
      setConfirmarDescarte(true);
      return;
    }
    setAberto(novoEstado);
  }

  return (
    <>
      <div className="mb-5 flex justify-end">
        <Button disabled={somenteLeitura} onClick={() => abrirFormulario(null)}>
          <PlusIcon aria-hidden="true" /> Novo serviço
        </Button>
      </div>

      {servicos.length === 0 ? (
        <EstadoVazio
          titulo="Nenhum serviço cadastrado"
          descricao="Cadastre seu primeiro serviço (ex: Corte de Cabelo, Tatuagem, Consultoria) para liberar sua agenda e receber clientes."
          acao={
            <Button
              disabled={somenteLeitura}
              onClick={() => abrirFormulario(null)}
            >
              Cadastrar meu primeiro serviço
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {servicos.map((servico) => (
            <Card key={servico.id} className="gap-4">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle>{servico.nome}</CardTitle>
                    <CardDescription className="mt-2 line-clamp-2">
                      {servico.descricao || "Sem descrição informada."}
                    </CardDescription>
                  </div>
                  <Badge variant="secondary">
                    {servico.ativo ? "Ativo" : "Pausado"}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="grid gap-2 text-sm">
                <p className="font-display text-2xl font-bold text-foreground">
                  {formatarDinheiro(servico.precoCentavos)}
                </p>
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Clock3Icon className="size-4 shrink-0" aria-hidden="true" />
                  {formatarDuracao(servico.duracaoMinutos)}
                  {servico.intervaloAposMinutos > 0
                    ? ` (+ ${formatarDuracao(servico.intervaloAposMinutos)} de pausa)`
                    : ""}
                </p>
                <p className="flex items-center gap-2 text-muted-foreground">
                  <WalletCardsIcon
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />
                  {cobranca[servico.regraCobranca]}
                  {servico.regraCobranca === "SINAL" &&
                  servico.valorSinalCentavos
                    ? ` (${formatarDinheiro(servico.valorSinalCentavos)})`
                    : ""}
                </p>
                <p className="flex items-center gap-2 text-muted-foreground">
                  <MapPinIcon className="size-4 shrink-0" aria-hidden="true" />
                  {local[servico.tipoLocal]}
                </p>
              </CardContent>

              <CardFooter className="mt-auto flex-wrap justify-between gap-3 border-t pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={somenteLeitura}
                  onClick={() => abrirFormulario(servico)}
                >
                  <PencilIcon aria-hidden="true" /> Editar
                </Button>
                <div className="flex items-center gap-2">
                  <Label
                    htmlFor={`ativo-${servico.id}`}
                    className="text-xs font-medium cursor-pointer"
                  >
                    {servico.ativo ? "Aceita reservas" : "Reservas pausadas"}
                  </Label>
                  <Switch
                    id={`ativo-${servico.id}`}
                    checked={servico.ativo}
                    disabled={
                      somenteLeitura || servicosPendentes.has(servico.id)
                    }
                    onCheckedChange={(ativo) => alterar(servico, ativo)}
                  />
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={aberto} onOpenChange={alterarAbertura}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {selecionado ? "Editar serviço" : "Criar novo serviço"}
            </DialogTitle>
            <DialogDescription>
              Configure o preço, duração e regras de cobrança de forma simples e
              intuitiva.
            </DialogDescription>
          </DialogHeader>
          <FormularioServico
            key={selecionado?.id ?? "novo"}
            servico={selecionado}
            aoAlterar={() => setFormularioAlterado(true)}
            aoSalvar={(salvo) => {
              setServicos((atuais) =>
                selecionado
                  ? atuais.map((item) => (item.id === salvo.id ? salvo : item))
                  : [...atuais, salvo],
              );
              setFormularioAlterado(false);
              setAberto(false);
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={confirmarDescarte} onOpenChange={setConfirmarDescarte}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Descartar alterações?</DialogTitle>
            <DialogDescription>
              Os dados modificados neste serviço ainda não foram salvos.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmarDescarte(false)}
            >
              Continuar editando
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmarDescarte(false);
                setFormularioAlterado(false);
                setAberto(false);
              }}
            >
              Descartar alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function FormularioServico({
  servico,
  aoAlterar,
  aoSalvar,
}: Readonly<{
  servico: ServicoDTO | null;
  aoAlterar: () => void;
  aoSalvar: (servico: ServicoDTO) => void;
}>) {
  const router = useRouter();
  const [regra, setRegra] = useState<RegraCobranca>(
    servico?.regraCobranca ?? "PRESENCIAL",
  );
  const [pendente, iniciarTransicao] = useTransition();
  const [erro, setErro] = useState<ErroActionDTO | null>(null);
  const errosPorCampo = converterErrosPorCampo(erro);

  function definirErroCampo(campo: string, mensagem: string) {
    setErro({
      codigo: "DADOS_INVALIDOS",
      mensagem,
      campos: [{ campo, mensagens: [mensagem] }],
    });
    window.requestAnimationFrame(() =>
      document
        .getElementById(
          campo === "precoCentavos"
            ? "preco"
            : campo === "valorSinalCentavos"
              ? "valorSinal"
              : campo,
        )
        ?.focus(),
    );
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = new FormData(evento.currentTarget);
    const descricao = String(form.get("descricao") ?? "").trim();
    const valorSinal = String(form.get("valorSinal") ?? "");
    const precoCentavos = converterReaisParaCentavos(
      String(form.get("preco") ?? ""),
    );
    const valorSinalCentavos =
      regra === "SINAL" ? converterReaisParaCentavos(valorSinal) : null;

    if (precoCentavos === null || precoCentavos <= 0) {
      definirErroCampo(
        "precoCentavos",
        "Por favor, digite um preço válido para o serviço (ex: 50,00 ou 120,00).",
      );
      return;
    }

    if (regra === "SINAL") {
      if (valorSinalCentavos === null || valorSinalCentavos <= 0) {
        definirErroCampo(
          "valorSinalCentavos",
          "Para cobrança com sinal, digite o valor que o cliente deve pagar antecipadamente (ex: 20,00).",
        );
        return;
      }
      if (valorSinalCentavos > precoCentavos) {
        definirErroCampo(
          "valorSinalCentavos",
          `O valor do sinal (${formatarDinheiro(valorSinalCentavos)}) não pode ser maior que o preço total do serviço (${formatarDinheiro(precoCentavos)}).`,
        );
        return;
      }
    }

    const input: SalvarServicoInput = {
      servicoId: servico?.id ?? null,
      nome: String(form.get("nome") ?? "").trim(),
      descricao: descricao || null,
      duracaoMinutos: Number(form.get("duracaoMinutos")),
      intervaloAposMinutos: Number(form.get("intervaloAposMinutos")),
      precoCentavos,
      regraCobranca: regra,
      valorSinalCentavos,
      tipoLocal: String(form.get("tipoLocal")) as TipoLocal,
    };

    setErro(null);
    iniciarTransicao(async () => {
      let resultado;
      try {
        resultado = await salvarServicoAction(input);
      } catch {
        setErro({
          codigo: "ERRO_INTERNO",
          mensagem: "Não foi possível salvar o serviço. Tente novamente.",
          campos: [],
        });
        return;
      }
      if (!resultado.sucesso) {
        setErro(resultado.erro);
        const primeiroCampo = resultado.erro.campos[0]?.campo;
        if (primeiroCampo) {
          window.requestAnimationFrame(() =>
            document
              .getElementById(
                primeiroCampo === "precoCentavos"
                  ? "preco"
                  : primeiroCampo === "valorSinalCentavos"
                    ? "valorSinal"
                    : primeiroCampo,
              )
              ?.focus(),
          );
        }
        return;
      }
      toast.success(
        servico
          ? "Serviço atualizado com sucesso!"
          : "Serviço criado com sucesso!",
      );
      aoSalvar(resultado.dados);
      router.refresh();
    });
  }

  return (
    <form onSubmit={enviar} onChange={aoAlterar} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="nome">Nome do serviço</Label>
        <Input
          id="nome"
          name="nome"
          placeholder="Ex.: Corte degradê ou consultoria…"
          defaultValue={servico?.nome ?? ""}
          required
          maxLength={120}
          aria-invalid={Boolean(errosPorCampo.nome)}
          aria-describedby={`nome-ajuda${errosPorCampo.nome ? " nome-erro" : ""}`}
        />
        <p id="nome-ajuda" className="text-xs text-muted-foreground">
          Esse é o nome que seu cliente verá ao escolher o atendimento.
        </p>
        {errosPorCampo.nome?.[0] ? (
          <p id="nome-erro" className="text-xs text-destructive">
            {errosPorCampo.nome[0]}
          </p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="descricao">
          Descrição ou o que está incluso (opcional)
        </Label>
        <Textarea
          id="descricao"
          name="descricao"
          placeholder="Ex.: Inclui lavagem e finalização…"
          defaultValue={servico?.descricao ?? ""}
          maxLength={1000}
          rows={3}
          aria-invalid={Boolean(errosPorCampo.descricao)}
          aria-describedby={
            errosPorCampo.descricao ? "descricao-erro" : undefined
          }
        />
        {errosPorCampo.descricao?.[0] ? (
          <p id="descricao-erro" className="text-xs text-destructive">
            {errosPorCampo.descricao[0]}
          </p>
        ) : null}
      </div>

      <fieldset className="grid gap-4 border-t pt-4 sm:grid-cols-3">
        <legend className="text-sm font-semibold">Duração e preço</legend>
        <CampoNumero
          id="duracaoMinutos"
          rotulo="Duração (minutos)"
          ajuda="Tempo do atendimento."
          valor={servico?.duracaoMinutos ?? 60}
          min={5}
          erro={errosPorCampo.duracaoMinutos?.[0]}
        />
        <CampoNumero
          id="intervaloAposMinutos"
          rotulo="Pausa após (minutos)"
          ajuda="Descanso ou limpeza."
          valor={servico?.intervaloAposMinutos ?? 0}
          min={0}
          erro={errosPorCampo.intervaloAposMinutos?.[0]}
        />
        <CampoDinheiro
          id="preco"
          rotulo="Preço Total (R$)"
          ajuda="Valor do serviço."
          valorCentavos={servico?.precoCentavos ?? 0}
          erro={errosPorCampo.precoCentavos?.[0]}
        />
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="regraCobranca">Como o cliente paga?</Label>
          <select
            id="regraCobranca"
            name="regraCobranca"
            value={regra}
            onChange={(e) => setRegra(e.target.value as RegraCobranca)}
            className="h-10 rounded-md border bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring"
            aria-invalid={Boolean(errosPorCampo.regraCobranca)}
            aria-describedby={`regraCobranca-ajuda${errosPorCampo.regraCobranca ? " regraCobranca-erro" : ""}`}
          >
            <option value="PRESENCIAL">Pagamento presencial (no local)</option>
            <option value="SINAL">
              Sinal antecipado via Pix (garante a vaga)
            </option>
            <option value="INTEGRAL_ANTECIPADO">
              100% antecipado no agendamento
            </option>
          </select>
          <p
            id="regraCobranca-ajuda"
            className="flex items-center gap-1 text-xs text-muted-foreground"
          >
            <HelpCircleIcon
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            {regra === "PRESENCIAL" &&
              "O cliente paga o valor total no dia do atendimento."}
            {regra === "SINAL" &&
              "O cliente transfere uma entrada por Pix para confirmar e o restante no dia."}
            {regra === "INTEGRAL_ANTECIPADO" &&
              "O cliente paga o valor total antecipadamente."}
          </p>
          {errosPorCampo.regraCobranca?.[0] ? (
            <p id="regraCobranca-erro" className="text-xs text-destructive">
              {errosPorCampo.regraCobranca[0]}
            </p>
          ) : null}
        </div>

        <div className="grid gap-2">
          <Label htmlFor="tipoLocal">Onde será realizado?</Label>
          <select
            id="tipoLocal"
            name="tipoLocal"
            defaultValue={servico?.tipoLocal ?? "ENDERECO_FIXO"}
            className="h-10 rounded-md border bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring"
            aria-invalid={Boolean(errosPorCampo.tipoLocal)}
            aria-describedby={`tipoLocal-ajuda${errosPorCampo.tipoLocal ? " tipoLocal-erro" : ""}`}
          >
            <option value="ENDERECO_FIXO">
              No meu endereço fixo (salão / estúdio)
            </option>
            <option value="DOMICILIO_CLIENTE">
              A domicílio (vou até a casa do cliente)
            </option>
            <option value="LOCAL_COMBINADO">
              Local a combinar com o cliente
            </option>
          </select>
          <p id="tipoLocal-ajuda" className="text-xs text-muted-foreground">
            Ajuda o cliente a saber se precisa se deslocar até você.
          </p>
          {errosPorCampo.tipoLocal?.[0] ? (
            <p id="tipoLocal-erro" className="text-xs text-destructive">
              {errosPorCampo.tipoLocal[0]}
            </p>
          ) : null}
        </div>
      </div>

      {regra === "SINAL" ? (
        <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
          <CampoDinheiro
            id="valorSinal"
            rotulo="Valor do sinal / entrada (R$)"
            ajuda="Quanto o cliente deve pagar por Pix para segurar o horário. O restante é pago no dia."
            valorCentavos={servico?.valorSinalCentavos ?? 0}
            erro={errosPorCampo.valorSinalCentavos?.[0]}
          />
        </div>
      ) : null}

      {erro ? (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm font-medium text-destructive"
        >
          {erro.mensagem}
        </div>
      ) : null}

      <DialogFooter className="sticky -bottom-6 mt-2 border-t bg-background py-4">
        <Button type="submit" disabled={pendente}>
          {pendente ? (
            <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
          ) : null}
          {servico ? "Salvar alterações" : "Criar serviço"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function CampoNumero({
  id,
  rotulo,
  ajuda,
  valor,
  min,
  erro,
  step = "1",
}: Readonly<{
  id: string;
  rotulo: string;
  ajuda?: string;
  valor: number;
  min: number;
  erro?: string;
  step?: string;
}>) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <Input
        id={id}
        name={id}
        type="number"
        defaultValue={valor}
        min={min}
        step={step}
        required
        aria-invalid={Boolean(erro)}
        aria-describedby={`${id}-ajuda${erro ? ` ${id}-erro` : ""}`}
      />
      {ajuda ? (
        <p id={`${id}-ajuda`} className="text-xs text-muted-foreground">
          {ajuda}
        </p>
      ) : null}
      {erro ? (
        <p id={`${id}-erro`} className="text-xs text-destructive">
          {erro}
        </p>
      ) : null}
    </div>
  );
}

function CampoDinheiro({
  id,
  rotulo,
  ajuda,
  valorCentavos,
  erro,
}: Readonly<{
  id: string;
  rotulo: string;
  ajuda?: string;
  valorCentavos: number;
  erro?: string;
}>) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <Input
        id={id}
        name={id}
        type="text"
        inputMode="decimal"
        placeholder="0,00"
        pattern="\d+(?:[.,]\d{1,2})?"
        defaultValue={
          valorCentavos > 0
            ? (valorCentavos / 100).toFixed(2).replace(".", ",")
            : ""
        }
        required
        aria-invalid={Boolean(erro)}
        aria-describedby={`${id}-ajuda${erro ? ` ${id}-erro` : ""}`}
      />
      <p id={`${id}-ajuda`} className="text-xs text-muted-foreground">
        {ajuda || "Digite o valor em reais (ex: 50,00 ou 100)."}
      </p>
      {erro ? (
        <p id={`${id}-erro`} className="text-xs text-destructive">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
