"use client";

import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  GlobeIcon,
  InfoIcon,
  LoaderCircleIcon,
  MapPinIcon,
  PhoneIcon,
  SearchIcon,
  ListChecksIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import type { ErroActionDTO } from "@/compartilhado/contratos-action";
import { converterErrosPorCampo } from "@/compartilhado/erros-formulario";
import {
  formatarTelefoneVisual,
  normalizarTelefoneParaE164,
} from "@/compartilhado/telefone";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert";
import { Badge } from "@/componentes/ui/badge";
import { Button } from "@/componentes/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/componentes/ui/card";
import { Input } from "@/componentes/ui/input";
import { Label } from "@/componentes/ui/label";
import { Textarea } from "@/componentes/ui/textarea";
import { salvarPerfilProfissionalAction } from "@/modulos/perfis/acoes";
import {
  OPCOES_CATEGORIA_FORMULARIO,
  VALOR_CATEGORIA_OUTROS,
  ehCategoriaPadrao,
} from "@/modulos/perfis/categorias";
import {
  type PendenciaPerfil,
  type PerfilProfissionalDTO,
  type SalvarPerfilProfissionalInput,
} from "@/modulos/perfis/contratos";
import {
  ErroConsultaCep,
  criarAdaptadorViaCepHttp,
} from "@/modulos/perfis/viacep";

const adaptadorViaCep = criarAdaptadorViaCepHttp();

const pendencias: Readonly<Record<PendenciaPerfil, string>> = {
  NOME_PUBLICO: "Nome público",
  CATEGORIA: "Categoria",
  WHATSAPP: "WhatsApp",
  CIDADE: "Cidade",
  ESTADO: "Estado",
  INSTRUCOES_COBRANCA: "Instruções de cobrança",
  SERVICO_ATIVO: "Serviço ativo",
  JANELA_ATENDIMENTO: "Horário de atendimento",
  ASSINATURA: "Plano ativo",
};

const fusosHorariosBrasil = [
  {
    valor: "America/Sao_Paulo",
    rotulo:
      "Horário de Brasília (Sul, Sudeste, Centro-Oeste, Nordeste), Padrão",
  },
  { valor: "America/Maceio", rotulo: "Alagoas e Sergipe (America/Maceio)" },
  {
    valor: "America/Fortaleza",
    rotulo: "Ceará, Maranhão, Piauí, RN, PB, PE (America/Fortaleza)",
  },
  { valor: "America/Recife", rotulo: "Pernambuco (America/Recife)" },
  { valor: "America/Salvador", rotulo: "Bahia (America/Salvador)" },
  { valor: "America/Belem", rotulo: "Pará e Amapá (America/Belem)" },
  { valor: "America/Manaus", rotulo: "Amazonas (1h a menos que Brasília)" },
  {
    valor: "America/Cuiaba",
    rotulo: "Mato Grosso / Mato Grosso do Sul (1h a menos que Brasília)",
  },
  {
    valor: "America/Porto_Velho",
    rotulo: "Rondônia (1h a menos que Brasília)",
  },
  { valor: "America/Boa_Vista", rotulo: "Roraima (1h a menos que Brasília)" },
  { valor: "America/Rio_Branco", rotulo: "Acre (2h a menos que Brasília)" },
  {
    valor: "America/Noronha",
    rotulo: "Fernando de Noronha (1h a mais que Brasília)",
  },
] as const;

const opcoesAntecedencia = [
  { minutos: 15, rotulo: "15 minutos antes" },
  { minutos: 30, rotulo: "30 minutos antes" },
  { minutos: 60, rotulo: "1 hora antes" },
  { minutos: 120, rotulo: "2 horas antes (Recomendado)" },
  { minutos: 180, rotulo: "3 horas antes" },
  { minutos: 240, rotulo: "4 horas antes" },
  { minutos: 1440, rotulo: "24 horas (1 dia de antecedência)" },
  { minutos: 2880, rotulo: "48 horas (2 dias de antecedência)" },
] as const;

const opcoesJanelaDias = [
  { dias: 15, rotulo: "15 dias à frente (Próximas 2 semanas)" },
  { dias: 30, rotulo: "30 dias à frente (Próximo 1 mês, Recomendado)" },
  { dias: 60, rotulo: "60 dias à frente (Próximos 2 meses)" },
  { dias: 90, rotulo: "90 dias à frente (Próximos 3 meses)" },
  { dias: 180, rotulo: "180 dias à frente (Próximos 6 meses)" },
  { dias: 365, rotulo: "365 dias à frente (Ano inteiro)" },
] as const;

function sanitizarSlug(valor: string): string {
  return valor
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatarCep(valor: string): string {
  const digitos = valor.replace(/\D/g, "").slice(0, 8);
  if (!digitos) return "";
  if (digitos.length <= 5) return digitos;
  return `${digitos.slice(0, 5)}-${digitos.slice(5, 8)}`;
}

export function FormularioPerfil({
  perfil,
}: Readonly<{ perfil: PerfilProfissionalDTO | null }>) {
  const router = useRouter();
  const [carregando, iniciarTransicao] = useTransition();
  const [erro, setErro] = useState<ErroActionDTO | null>(null);
  const consultaCepAtual = useRef<AbortController | null>(null);

  // Estados dos campos
  const [nomePublico, setNomePublico] = useState(perfil?.nomePublico ?? "");
  const [slug, setSlug] = useState(perfil?.slug ?? "");
  const [corDestaque, setCorDestaque] = useState(perfil?.corDestaque ?? "");
  const [slugCustomizado, setSlugCustomizado] = useState(Boolean(perfil?.slug));

  const categoriaInicial = perfil?.categoria ?? "TATUAGEM";
  const categoriaEhPadrao = ehCategoriaPadrao(categoriaInicial);

  const [categoriaSelecionada, setCategoriaSelecionada] = useState<string>(
    categoriaEhPadrao ? categoriaInicial : VALOR_CATEGORIA_OUTROS,
  );
  const [categoriaPersonalizada, setCategoriaPersonalizada] = useState<string>(
    categoriaEhPadrao ? "" : categoriaInicial,
  );

  const [telefoneWhatsapp, setTelefoneWhatsapp] = useState(() =>
    formatarTelefoneVisual(perfil?.telefoneWhatsapp ?? ""),
  );

  const [cep, setCep] = useState("");
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [erroCep, setErroCep] = useState<string | null>(null);
  const [cidade, setCidade] = useState(perfil?.cidade ?? "");
  const [estado, setEstado] = useState(perfil?.estado ?? "");
  const [enderecoCompleto, setEnderecoCompleto] = useState(
    perfil?.enderecoCompleto ?? "",
  );

  const [fusoHorario, setFusoHorario] = useState(
    perfil?.fusoHorario ?? "America/Sao_Paulo",
  );

  const [antecedenciaMinutos, setAntecedenciaMinutos] = useState<number>(
    perfil?.antecedenciaMinimaMinutos ?? 120,
  );
  const [antecedenciaPersonalizada, setAntecedenciaPersonalizada] = useState(
    !opcoesAntecedencia.some(
      (op) => op.minutos === (perfil?.antecedenciaMinimaMinutos ?? 120),
    ),
  );

  const [janelaDias, setJanelaDias] = useState<number>(
    perfil?.janelaAgendamentoDias ?? 60,
  );
  const [janelaPersonalizada, setJanelaPersonalizada] = useState(
    !opcoesJanelaDias.some(
      (op) => op.dias === (perfil?.janelaAgendamentoDias ?? 60),
    ),
  );
  const errosPorCampo = converterErrosPorCampo(erro);

  useEffect(
    () => () => {
      consultaCepAtual.current?.abort();
    },
    [],
  );

  function focarPrimeiroCampo(erroAction: ErroActionDTO) {
    const primeiroCampo = erroAction.campos[0]?.campo;
    if (!primeiroCampo) return;
    const idsAlternativos: Readonly<Record<string, string>> = {
      antecedenciaMinimaMinutos: antecedenciaPersonalizada
        ? "antecedenciaMinimaMinutos"
        : "antecedencia-seletor",
      janelaAgendamentoDias: janelaPersonalizada
        ? "janelaAgendamentoDias"
        : "janela-seletor",
    };
    window.requestAnimationFrame(() => {
      const campo = document.getElementById(
        idsAlternativos[primeiroCampo] ?? primeiroCampo,
      );
      const secao = campo?.closest("details");
      if (secao) secao.open = true;
      campo?.focus();
    });
  }

  function definirErroCampo(campo: string, mensagem: string) {
    const novoErro: ErroActionDTO = {
      codigo: "DADOS_INVALIDOS",
      mensagem,
      campos: [{ campo, mensagens: [mensagem] }],
    };
    setErro(novoErro);
    focarPrimeiroCampo(novoErro);
  }

  function atualizarNomePublico(novoNome: string) {
    setNomePublico(novoNome);
    if (!slugCustomizado) {
      setSlug(sanitizarSlug(novoNome));
    }
  }

  function atualizarSlug(novoSlug: string) {
    setSlug(sanitizarSlug(novoSlug));
    setSlugCustomizado(true);
  }

  async function consultarCep(cepDigitado: string) {
    const cepLimpo = cepDigitado.replace(/\D/g, "");
    if (cepLimpo.length !== 8) return;

    consultaCepAtual.current?.abort();
    const controlador = new AbortController();
    consultaCepAtual.current = controlador;
    setErroCep(null);
    setBuscandoCep(true);
    try {
      const endereco = await adaptadorViaCep.consultar(
        cepLimpo,
        controlador.signal,
      );
      setCidade(endereco.cidade);
      setEstado(endereco.estado);

      if (endereco.logradouro) {
        const complementoBairro = endereco.bairro
          ? ` - ${endereco.bairro}`
          : "";
        setEnderecoCompleto(`${endereco.logradouro}${complementoBairro}`);
      }

      toast.success("Cidade, estado e endereço preenchidos pelo CEP!");
    } catch (erroCep) {
      if (
        erroCep instanceof ErroConsultaCep &&
        erroCep.codigo === "CANCELADA"
      ) {
        return;
      }
      const mensagem =
        erroCep instanceof ErroConsultaCep
          ? `${erroCep.message} Preencha o endereço manualmente.`
          : "Não foi possível consultar o CEP. Preencha o endereço manualmente.";
      setErroCep(mensagem);
      toast.error(mensagem);
    } finally {
      if (consultaCepAtual.current === controlador) {
        consultaCepAtual.current = null;
        setBuscandoCep(false);
      }
    }
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = new FormData(evento.currentTarget);

    const telefoneE164 = normalizarTelefoneParaE164(telefoneWhatsapp);
    if (!/^55\d{10,11}$/.test(telefoneE164)) {
      definirErroCampo(
        "telefoneWhatsapp",
        "Informe um número de WhatsApp válido com DDD.",
      );
      return;
    }

    if (!slug || slug.length < 3) {
      definirErroCampo(
        "slug",
        "O identificador do seu perfil precisa ter pelo menos 3 caracteres.",
      );
      return;
    }

    let categoriaFinal = categoriaSelecionada;
    if (categoriaSelecionada === VALOR_CATEGORIA_OUTROS) {
      const personalizada = categoriaPersonalizada.trim();
      if (!personalizada || personalizada.length < 2) {
        definirErroCampo(
          "categoria",
          "Por favor, escreva o nome da sua profissão (pelo menos 2 caracteres).",
        );
        return;
      }
      if (personalizada.length > 60) {
        definirErroCampo(
          "categoria",
          "O nome da profissão deve ter no máximo 60 caracteres.",
        );
        return;
      }
      categoriaFinal = personalizada;
    }

    const input: SalvarPerfilProfissionalInput = {
      slug,
      nomePublico: nomePublico.trim(),
      categoria: categoriaFinal,
      biografia: String(form.get("biografia") ?? "").trim() || null,
      corDestaque: String(form.get("corDestaque") ?? "") || null,
      telefoneWhatsapp: telefoneE164,
      instagram: String(form.get("instagram") ?? "").trim() || null,
      enderecoCompleto:
        enderecoCompleto
          .replace(/,\s*n[º°.]*\s*$/i, "")
          .replace(/,\s*n[uú]mero\s*$/i, "")
          .replace(/,\s*num\b\.?\s*$/i, "")
          .trim() || null,
      instrucoesCobrancaExterna:
        String(form.get("instrucoesCobrancaExterna") ?? "").trim() || null,
      cidade: cidade.trim(),
      estado: estado.trim().toUpperCase(),
      fusoHorario,
      antecedenciaMinimaMinutos: antecedenciaMinutos,
      janelaAgendamentoDias: janelaDias,
    };

    setErro(null);
    iniciarTransicao(async () => {
      let resultado;
      try {
        resultado = await salvarPerfilProfissionalAction(input);
      } catch {
        setErro({
          codigo: "ERRO_INTERNO",
          mensagem: "Não foi possível salvar o perfil. Tente novamente.",
          campos: [],
        });
        return;
      }
      if (!resultado.sucesso) {
        setErro(resultado.erro);
        focarPrimeiroCampo(resultado.erro);
        return;
      }
      toast.success("Perfil profissional salvo com sucesso!");
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <form
        id="formulario-perfil"
        onSubmit={enviar}
        className="min-w-0 space-y-5"
        onInvalidCapture={(evento) => {
          const secao = (evento.target as HTMLElement).closest("details");
          if (secao) secao.open = true;
        }}
      >
        <div className="sticky top-15 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card/95 backdrop-blur shadow-popover p-3 lg:top-3">
          <p className="text-sm text-muted-foreground">
            {perfil
              ? "Revise as seções e salve suas alterações."
              : "Preencha o essencial para começar seu teste."}
          </p>
          <Button type="submit" disabled={carregando}>
            {carregando ? "Salvando…" : "Salvar perfil"}
          </Button>
        </div>
        {erro ? (
          <Alert variant="destructive" aria-live="polite">
            <AlertCircleIcon aria-hidden="true" />
            <AlertTitle>Não foi possível salvar</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>{erro.mensagem}</p>
              <p className="text-xs">Revise os campos indicados abaixo.</p>
            </AlertDescription>
          </Alert>
        ) : null}

        {/* 1. APRESENTAÇÃO */}
        <details
          id="apresentacao"
          open
          className="group scroll-mt-40 rounded-lg border bg-card"
        >
          <summary className="cursor-pointer px-5 py-5">
            <div className="inline-flex items-center gap-2">
              <GlobeIcon className="size-5 text-primary" aria-hidden="true" />
              <span className="font-display text-base font-semibold">
                Apresentação
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Essas informações aparecem na sua página pública para os clientes.
            </p>
          </summary>
          <CardContent className="grid gap-5 border-t px-5 py-5 sm:grid-cols-2">
            <Campo
              id="nomePublico"
              rotulo="Nome público ou nome do estúdio"
              ajuda="Como você é conhecido ou o nome da sua marca."
              erro={errosPorCampo.nomePublico?.[0]}
            >
              <Input
                id="nomePublico"
                name="nomePublico"
                value={nomePublico}
                onChange={(e) => atualizarNomePublico(e.target.value)}
                placeholder="Ex.: Studio João Silva ou Barbearia Vintage…"
                required
                maxLength={80}
                autoComplete="organization"
                aria-invalid={Boolean(errosPorCampo.nomePublico)}
                aria-describedby={`nomePublico-ajuda${errosPorCampo.nomePublico ? " nomePublico-erro" : ""}`}
              />
            </Campo>

            <Campo
              id="slug"
              rotulo="Nome de usuário / Identificador do perfil"
              ajuda="Nome exclusivo do seu perfil para identificar sua página. Use apenas letras minúsculas, números e hífens."
              erro={errosPorCampo.slug?.[0]}
            >
              <Input
                id="slug"
                name="slug"
                value={slug}
                onChange={(e) => atualizarSlug(e.target.value)}
                placeholder="Ex.: joao-silva, barbearia-vintage"
                required
                pattern="[a-z0-9-]+"
                autoComplete="username"
                aria-invalid={Boolean(errosPorCampo.slug)}
                aria-describedby={`slug-ajuda${errosPorCampo.slug ? " slug-erro" : ""}`}
              />
            </Campo>

            <div className="space-y-3">
              <Campo
                id="categoria"
                rotulo="Profissão"
                ajuda="Selecione sua área de atuação ou escolha 'Outros' para personalizar."
                erro={errosPorCampo.categoria?.[0]}
              >
                <select
                  id="categoria"
                  name="categoriaSelect"
                  value={categoriaSelecionada}
                  onChange={(evento) => {
                    const novoValor = evento.target.value;
                    setCategoriaSelecionada(novoValor);
                    if (novoValor !== VALOR_CATEGORIA_OUTROS) {
                      setCategoriaPersonalizada("");
                    }
                  }}
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  aria-invalid={Boolean(errosPorCampo.categoria)}
                  aria-describedby={`categoria-ajuda${errosPorCampo.categoria ? " categoria-erro" : ""}`}
                >
                  {OPCOES_CATEGORIA_FORMULARIO.map((categoria) => (
                    <option key={categoria.id} value={categoria.id}>
                      {categoria.rotulo}
                    </option>
                  ))}
                </select>

                {categoriaSelecionada === VALOR_CATEGORIA_OUTROS && (
                  <div className="mt-3 space-y-1.5 animate-in fade-in-50 duration-200">
                    <Label
                      htmlFor="categoriaPersonalizada"
                      className="text-xs font-medium text-foreground"
                    >
                      Qual é a sua profissão?{" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="categoriaPersonalizada"
                      name="categoriaPersonalizada"
                      placeholder="Ex.: Artesão, Marceneiro, Músico, Cuidador…"
                      value={categoriaPersonalizada}
                      onChange={(e) =>
                        setCategoriaPersonalizada(e.target.value)
                      }
                      maxLength={60}
                      autoFocus
                      className="h-9"
                      aria-invalid={Boolean(errosPorCampo.categoria)}
                    />
                    <p className="text-[0.8rem] text-muted-foreground">
                      Essa profissão aparecerá em destaque no seu perfil público
                      para os clientes.
                    </p>
                  </div>
                )}
              </Campo>
            </div>

            <Campo
              id="instagram"
              rotulo="Instagram (opcional)"
              ajuda="Aparece com link clicável para os clientes verem seus trabalhos."
            >
              <Input
                id="instagram"
                name="instagram"
                autoComplete="off"
                spellCheck={false}
                defaultValue={perfil?.instagram ?? ""}
                placeholder="Ex.: @joaosilva.tattoo"
              />
            </Campo>

            <div className="sm:col-span-2">
              <Campo
                id="biografia"
                rotulo="Apresentação / Sobre você (opcional)"
                ajuda="Conte um pouco sobre sua experiência, estilo de trabalho ou diferenciais."
              >
                <Textarea
                  id="biografia"
                  name="biografia"
                  defaultValue={perfil?.biografia ?? ""}
                  placeholder="Ex.: Especialista com mais de 7 anos de experiência…"
                  maxLength={1000}
                  rows={3}
                />
              </Campo>
            </div>
            <Campo
              id="corDestaque"
              rotulo="Cor de destaque do perfil público"
              ajuda="Aparece apenas na sua página de agendamento."
            >
              <select id="corDestaque" name="corDestaque" value={corDestaque} onChange={(evento) => setCorDestaque(evento.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                <option value="">Padrão do agendaJá</option>
                <option value="#D97706">Dourado</option>
                <option value="#059669">Esmeralda</option>
                <option value="#DC2626">Vermelho</option>
                <option value="#2563EB">Azul</option>
              </select>
              {corDestaque ? <span className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><span className="size-4 rounded-full border" style={{ backgroundColor: corDestaque }} /> Prévia da cor escolhida</span> : null}
            </Campo>
          </CardContent>
        </details>

        {/* 2. CONTATO E LOCALIZAÇÃO */}
        <details
          id="contato-pagamento"
          open
          className="group scroll-mt-40 rounded-lg border bg-card"
        >
          <summary className="cursor-pointer px-5 py-5">
            <div className="inline-flex items-center gap-2">
              <PhoneIcon className="size-5 text-primary" aria-hidden="true" />
              <span className="font-display text-base font-semibold">
                Contato e pagamento
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Dados usados para contato direto com o cliente e instruções de
              acerto financeiro.
            </p>
          </summary>
          <CardContent className="grid gap-5 border-t px-5 py-5 sm:grid-cols-2">
            <Campo
              id="telefoneWhatsapp"
              rotulo="WhatsApp para contato com clientes"
              ajuda="Apenas números (DDD + celular). O sistema formata automaticamente."
              erro={errosPorCampo.telefoneWhatsapp?.[0]}
            >
              <Input
                id="telefoneWhatsapp"
                name="telefoneWhatsapp"
                type="tel"
                value={telefoneWhatsapp}
                onChange={(e) =>
                  setTelefoneWhatsapp(formatarTelefoneVisual(e.target.value))
                }
                placeholder="(11) 98765-4321"
                required
                autoComplete="tel"
                aria-invalid={Boolean(errosPorCampo.telefoneWhatsapp)}
                aria-describedby={`telefoneWhatsapp-ajuda${errosPorCampo.telefoneWhatsapp ? " telefoneWhatsapp-erro" : ""}`}
              />
            </Campo>

            <Campo
              id="cep"
              rotulo="Buscar endereço por CEP (opcional)"
              ajuda="Digite os 8 números do seu CEP para preencher cidade, estado e rua automaticamente."
            >
              <div className="flex items-center gap-2">
                <Input
                  id="cep"
                  name="cep"
                  value={cep}
                  onChange={(e) => {
                    const novoCep = formatarCep(e.target.value);
                    setCep(novoCep);
                    if (novoCep.replace(/\D/g, "").length === 8) {
                      consultarCep(novoCep);
                    } else {
                      consultaCepAtual.current?.abort();
                    }
                  }}
                  placeholder="00000-000"
                  maxLength={9}
                  autoComplete="postal-code"
                  inputMode="numeric"
                  aria-invalid={Boolean(erroCep)}
                  aria-describedby={`cep-ajuda${erroCep ? " cep-erro" : ""}`}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => consultarCep(cep)}
                  disabled={buscandoCep || cep.replace(/\D/g, "").length !== 8}
                >
                  {buscandoCep ? (
                    <LoaderCircleIcon
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <SearchIcon className="size-4" aria-hidden="true" />
                  )}
                  Buscar
                </Button>
              </div>
              {erroCep ? (
                <p
                  id="cep-erro"
                  className="text-xs font-medium text-destructive"
                  aria-live="polite"
                >
                  {erroCep}
                </p>
              ) : null}
            </Campo>

            <Campo id="cidade" rotulo="Cidade" erro={errosPorCampo.cidade?.[0]}>
              <Input
                id="cidade"
                name="cidade"
                value={cidade}
                onChange={(e) => setCidade(e.target.value)}
                placeholder="Ex.: São Paulo ou Maceió…"
                required
                autoComplete="address-level2"
                aria-invalid={Boolean(errosPorCampo.cidade)}
                aria-describedby={
                  errosPorCampo.cidade ? "cidade-erro" : undefined
                }
              />
            </Campo>

            <Campo
              id="estado"
              rotulo="Estado (UF)"
              ajuda="Sigla com 2 letras (ex: SP, AL, RJ)."
              erro={errosPorCampo.estado?.[0]}
            >
              <Input
                id="estado"
                name="estado"
                value={estado}
                onChange={(e) =>
                  setEstado(e.target.value.toUpperCase().slice(0, 2))
                }
                placeholder="SP"
                required
                minLength={2}
                maxLength={2}
                autoComplete="address-level1"
                aria-invalid={Boolean(errosPorCampo.estado)}
                aria-describedby={`estado-ajuda${errosPorCampo.estado ? " estado-erro" : ""}`}
              />
            </Campo>

            <div className="sm:col-span-2">
              <Campo
                id="enderecoCompleto"
                rotulo="Endereço de atendimento (opcional)"
                ajuda="Rua, número, sala, bairro ou ponto de referência. Se você atende a domicílio ou em local a combinar, pode deixar em branco."
              >
                <div className="relative">
                  <Input
                    id="enderecoCompleto"
                    name="enderecoCompleto"
                    value={enderecoCompleto}
                    onChange={(e) => setEnderecoCompleto(e.target.value)}
                    placeholder="Ex.: Rua das Flores, 123, Sala 4 - Centro"
                  />
                  <MapPinIcon
                    className="pointer-events-none absolute right-3 top-2.5 size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </div>
              </Campo>
            </div>

            <div className="sm:col-span-2">
              <Campo
                id="instrucoesCobrancaExterna"
                rotulo="Instruções de pagamento direto (Pix, prazo e regras)"
                ajuda="Explique como o cliente deve pagar (sua chave Pix, prazo de pagamento, etc.). O dinheiro vai 100% direto para você; o sistema não cobra taxa sobre atendimentos."
                erro={errosPorCampo.instrucoesCobrancaExterna?.[0]}
              >
                <Textarea
                  id="instrucoesCobrancaExterna"
                  name="instrucoesCobrancaExterna"
                  defaultValue={perfil?.instrucoesCobrancaExterna ?? ""}
                  placeholder="Ex.: Faça o Pix de 50% para a chave (11) 99999-9999 e avise após pagar. Vou conferir o recebimento e aprovar a reserva; o restante é pago no dia."
                  rows={3}
                  aria-invalid={Boolean(
                    errosPorCampo.instrucoesCobrancaExterna,
                  )}
                  aria-describedby={`instrucoesCobrancaExterna-ajuda${errosPorCampo.instrucoesCobrancaExterna ? " instrucoesCobrancaExterna-erro" : ""}`}
                />
              </Campo>
            </div>
          </CardContent>
        </details>

        {/* 3. REGRAS DA AGENDA */}
        <details
          id="regras-agenda"
          className="group scroll-mt-40 rounded-lg border bg-card"
        >
          <summary className="cursor-pointer px-5 py-5">
            <div className="inline-flex items-center gap-2">
              <ClockIcon className="size-5 text-primary" aria-hidden="true" />
              <span className="font-display text-base font-semibold">
                Regras da agenda
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Configurações que controlam quando e como os clientes podem
              agendar horários com você.
            </p>
          </summary>
          <CardContent className="space-y-6 border-t px-5 py-5">
            {/* Explicação Didática */}
            <div className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
              <div className="flex items-start gap-2.5">
                <InfoIcon
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-semibold text-foreground">
                    Como o sistema calcula os horários disponíveis?
                  </p>
                  <p>
                    O sistema combina os horários livres da sua semana com a
                    duração dos serviços escolhidos. As regras abaixo garantem
                    que você nunca seja pego de surpresa e que sua agenda não
                    fique aberta para meses distantes sem controle.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              {/* FUSO HORÁRIO */}
              <div className="sm:col-span-2">
                <Campo
                  id="fusoHorario"
                  rotulo="Fuso horário da sua região"
                  ajuda="Garante que os horários marcados estejam exatamente no relógio do seu estado, sem erro de fuso."
                  erro={errosPorCampo.fusoHorario?.[0]}
                >
                  <select
                    id="fusoHorario"
                    name="fusoHorario"
                    value={fusoHorario}
                    onChange={(e) => setFusoHorario(e.target.value)}
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    required
                    aria-invalid={Boolean(errosPorCampo.fusoHorario)}
                    aria-describedby={`fusoHorario-ajuda${errosPorCampo.fusoHorario ? " fusoHorario-erro" : ""}`}
                  >
                    {fusosHorariosBrasil.map((item) => (
                      <option key={item.valor} value={item.valor}>
                        {item.rotulo}
                      </option>
                    ))}
                  </select>
                </Campo>
              </div>

              {/* ANTECEDÊNCIA MÍNIMA */}
              <div className="space-y-2">
                <Campo
                  id="antecedenciaMinimaMinutos"
                  controleId={
                    antecedenciaPersonalizada
                      ? "antecedenciaMinimaMinutos"
                      : "antecedencia-seletor"
                  }
                  rotulo="Antecedência mínima para agendar"
                  ajuda="Quanto tempo de aviso você precisa antes de um atendimento."
                  erro={errosPorCampo.antecedenciaMinimaMinutos?.[0]}
                >
                  <select
                    id="antecedencia-seletor"
                    name="antecedenciaSeletor"
                    value={
                      antecedenciaPersonalizada
                        ? "personalizado"
                        : antecedenciaMinutos
                    }
                    onChange={(e) => {
                      if (e.target.value === "personalizado") {
                        setAntecedenciaPersonalizada(true);
                      } else {
                        setAntecedenciaPersonalizada(false);
                        setAntecedenciaMinutos(Number(e.target.value));
                      }
                    }}
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    aria-invalid={Boolean(
                      errosPorCampo.antecedenciaMinimaMinutos,
                    )}
                    aria-describedby={`antecedenciaMinimaMinutos-ajuda${errosPorCampo.antecedenciaMinimaMinutos ? " antecedenciaMinimaMinutos-erro" : ""}`}
                  >
                    {opcoesAntecedencia.map((item) => (
                      <option key={item.minutos} value={item.minutos}>
                        {item.rotulo}
                      </option>
                    ))}
                    <option value="personalizado">
                      Personalizado (digitar em minutos)…
                    </option>
                  </select>
                </Campo>

                {antecedenciaPersonalizada ? (
                  <div className="flex items-center gap-2 pt-1">
                    <Input
                      id="antecedenciaMinimaMinutos"
                      name="antecedenciaMinimaMinutos"
                      type="number"
                      min={0}
                      max={10080}
                      step={1}
                      value={antecedenciaMinutos}
                      onChange={(e) =>
                        setAntecedenciaMinutos(Number(e.target.value))
                      }
                      required
                      aria-invalid={Boolean(
                        errosPorCampo.antecedenciaMinimaMinutos,
                      )}
                      aria-describedby={`antecedenciaMinimaMinutos-ajuda${errosPorCampo.antecedenciaMinimaMinutos ? " antecedenciaMinimaMinutos-erro" : ""}`}
                    />
                    <span className="text-xs text-muted-foreground">
                      minutos
                    </span>
                  </div>
                ) : null}

                <p className="text-xs text-muted-foreground">
                  <strong>Exemplo:</strong> Com 2 horas (120 min), um cliente
                  não consegue agendar para daqui a 15 minutos em cima da hora;
                  ele só verá vagas a partir de 2 horas à frente.
                </p>
              </div>

              {/* JANELA DE AGENDAMENTO */}
              <div className="space-y-2">
                <Campo
                  id="janelaAgendamentoDias"
                  controleId={
                    janelaPersonalizada
                      ? "janelaAgendamentoDias"
                      : "janela-seletor"
                  }
                  rotulo="Agenda aberta para os próximos"
                  ajuda="Quantos dias no futuro os clientes conseguem visualizar e reservar."
                  erro={errosPorCampo.janelaAgendamentoDias?.[0]}
                >
                  <select
                    id="janela-seletor"
                    name="janelaSeletor"
                    value={janelaPersonalizada ? "personalizado" : janelaDias}
                    onChange={(e) => {
                      if (e.target.value === "personalizado") {
                        setJanelaPersonalizada(true);
                      } else {
                        setJanelaPersonalizada(false);
                        setJanelaDias(Number(e.target.value));
                      }
                    }}
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    aria-invalid={Boolean(errosPorCampo.janelaAgendamentoDias)}
                    aria-describedby={`janelaAgendamentoDias-ajuda${errosPorCampo.janelaAgendamentoDias ? " janelaAgendamentoDias-erro" : ""}`}
                  >
                    {opcoesJanelaDias.map((item) => (
                      <option key={item.dias} value={item.dias}>
                        {item.rotulo}
                      </option>
                    ))}
                    <option value="personalizado">
                      Personalizado (digitar em dias)…
                    </option>
                  </select>
                </Campo>

                {janelaPersonalizada ? (
                  <div className="flex items-center gap-2 pt-1">
                    <Input
                      id="janelaAgendamentoDias"
                      name="janelaAgendamentoDias"
                      type="number"
                      min={1}
                      max={365}
                      step={1}
                      value={janelaDias}
                      onChange={(e) => setJanelaDias(Number(e.target.value))}
                      required
                      aria-invalid={Boolean(
                        errosPorCampo.janelaAgendamentoDias,
                      )}
                      aria-describedby={`janelaAgendamentoDias-ajuda${errosPorCampo.janelaAgendamentoDias ? " janelaAgendamentoDias-erro" : ""}`}
                    />
                    <span className="text-xs text-muted-foreground">dias</span>
                  </div>
                ) : null}

                <p className="text-xs text-muted-foreground">
                  <strong>Exemplo:</strong> Com 30 dias, os clientes só veem
                  vagas para o próximo mês. Isso evita que agendem para datas
                  distantes antes de você planejar férias.
                </p>
              </div>
            </div>
          </CardContent>
        </details>

        {/* BOTÃO SALVAR */}
        <div className="flex items-center justify-between gap-4 pt-2">
          <Button type="submit" size="lg" disabled={carregando}>
            {carregando ? (
              <LoaderCircleIcon
                className="size-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2Icon className="size-4" aria-hidden="true" />
            )}
            Salvar perfil
          </Button>
        </div>
      </form>

      {/* LATERAL / STATUS DO PERFIL */}
      <aside className="order-first min-w-0 space-y-6 xl:order-last">
        <Card className="xl:sticky xl:top-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <ListChecksIcon
                className="size-5 text-primary"
                aria-hidden="true"
              />
              <CardTitle>Publicação do perfil</CardTitle>
            </div>
            <CardDescription>
              {perfil?.visivelNoDiretorio
                ? "Seu perfil está 100% completo e visível para novos clientes."
                : "Complete os passos abaixo para liberar sua agenda e aparecer no diretório."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {perfil ? (
              <p className="text-sm font-medium">
                {Object.keys(pendencias).length - perfil.pendencias.length} de {Object.keys(pendencias).length} requisitos de publicação concluídos.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">Salve o perfil para acompanhar seu progresso de publicação.</p>
            )}
            {perfil?.visivelNoDiretorio ? (
              <Badge className="bg-success/10 text-success px-3 py-1 text-sm font-semibold">
                Perfil publicado
              </Badge>
            ) : null}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">
                {perfil?.pendencias.length === 0 ? "Requisitos de publicação concluídos." : perfil ? "Pendências do último perfil salvo:" : "O que falta para publicar:"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(
                  perfil?.pendencias ?? [
                    "NOME_PUBLICO",
                    "CATEGORIA",
                    "WHATSAPP",
                    "CIDADE",
                    "ESTADO",
                    "INSTRUCOES_COBRANCA",
                    "SERVICO_ATIVO",
                    "JANELA_ATENDIMENTO",
                    "ASSINATURA",
                  ]
                ).map((item) => (
                  <Link
                    key={item}
                    className="inline-flex min-h-11 items-center rounded-md border px-3 text-sm hover:bg-muted"
                    href={
                      item === "SERVICO_ATIVO"
                        ? "/painel/servicos"
                        : item === "JANELA_ATENDIMENTO"
                          ? "/painel/agenda?aba=horarios"
                          : item === "ASSINATURA"
                            ? "/painel/assinatura"
                            : ["NOME_PUBLICO", "CATEGORIA"].includes(item)
                              ? "#apresentacao"
                              : "#contato-pagamento"
                    }
                    onClick={() => {
                      const id = ["NOME_PUBLICO", "CATEGORIA"].includes(item)
                        ? "apresentacao"
                        : "contato-pagamento";
                      const secao = document.getElementById(id);
                      if (secao instanceof HTMLDetailsElement)
                        secao.open = true;
                    }}
                  >
                    {pendencias[item]}
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">Dica rápida:</p>
              <p className="mt-1">
                Após salvar o perfil, cadastre seus serviços na aba{" "}
                <strong>Serviços</strong> e configure seus dias e horários de
                trabalho na aba <strong>Agenda</strong>.
              </p>
            </div>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}

function Campo({
  id,
  controleId = id,
  rotulo,
  ajuda,
  erro,
  children,
}: Readonly<{
  id: string;
  controleId?: string;
  rotulo: string;
  ajuda?: string;
  erro?: string;
  children: React.ReactNode;
}>) {
  return (
    <div className="grid gap-2">
      <Label
        htmlFor={controleId}
        className="text-sm font-semibold leading-tight"
      >
        {rotulo}
      </Label>
      {children}
      {ajuda ? (
        <p id={`${id}-ajuda`} className="text-xs text-muted-foreground">
          {ajuda}
        </p>
      ) : null}
      {erro ? (
        <p id={`${id}-erro`} className="text-xs font-medium text-destructive">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
