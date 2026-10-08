import { combinarClasses } from "@/compartilhado/utils";
import type { MembroEquipePublicoDTO } from "@/modulos/equipe/contratos";

export function SeletorProfissional({
  membros,
  selecionadoId,
  aoSelecionar,
}: Readonly<{
  membros: readonly MembroEquipePublicoDTO[];
  selecionadoId: string | null;
  aoSelecionar: (id: string | null) => void;
}>) {
  return (
    <fieldset className="mb-6">
      <legend className="font-display text-lg font-semibold">
        Com quem você quer agendar?
      </legend>
      <p className="mt-1 text-sm text-muted-foreground">
        Veja os horários do seu profissional preferido ou escolha sem
        preferência.
      </p>
      {membros.length ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {[{ id: "", nome: "Sem preferência" }, ...membros].map((membro) => (
            <label
              key={membro.id}
              className={combinarClasses(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-md border p-3 text-sm transition-colors hover:bg-accent focus-within:ring-2 focus-within:ring-ring",
                (selecionadoId ?? "") === membro.id &&
                  "border-primary bg-primary/5",
              )}
            >
              <input
                type="radio"
                name="profissional"
                value={membro.id}
                checked={(selecionadoId ?? "") === membro.id}
                onChange={() => aoSelecionar(membro.id || null)}
                className="size-4 shrink-0 accent-primary"
              />
              <span className="min-w-0 break-words font-medium">
                {membro.nome}
                {!membro.id ? (
                  <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                    Qualquer profissional disponível para os serviços
                  </span>
                ) : null}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <p
          role="status"
          className="mt-3 rounded-md border p-3 text-sm text-muted-foreground"
        >
          Nenhum profissional está disponível para essa combinação de serviços.
          Volte aos serviços e escolha outra combinação.
        </p>
      )}
    </fieldset>
  );
}
