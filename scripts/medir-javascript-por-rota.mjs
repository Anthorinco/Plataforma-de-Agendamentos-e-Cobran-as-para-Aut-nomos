import { gzipSync } from "node:zlib";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const raizBuild = join(process.cwd(), ".next");
const raizApp = join(raizBuild, "server", "app");

if (!existsSync(join(raizBuild, "build-manifest.json"))) {
  console.error("Build não encontrado. Execute `npm run build` antes da medição.");
  process.exitCode = 1;
} else {
  const buildManifest = JSON.parse(
    readFileSync(join(raizBuild, "build-manifest.json"), "utf8"),
  );
  const compartilhados = buildManifest.rootMainFiles ?? [];

  function listarManifestos(diretorio) {
    return readdirSync(diretorio, { withFileTypes: true }).flatMap((entrada) => {
      const caminho = join(diretorio, entrada.name);
      if (entrada.isDirectory()) return listarManifestos(caminho);
      return entrada.name.endsWith("_client-reference-manifest.js")
        ? [caminho]
        : [];
    });
  }

  function lerManifesto(caminho) {
    const conteudo = readFileSync(caminho, "utf8").trim();
    const inicio = conteudo.indexOf("={");
    const fim = conteudo.lastIndexOf(";");
    if (inicio < 0) throw new Error(`Manifesto inválido: ${caminho}`);
    return JSON.parse(conteudo.slice(inicio + 1, fim < 0 ? undefined : fim));
  }

  function rotaDoManifesto(caminho) {
    const relativo = relative(raizApp, caminho).split(sep).join("/");
    const semManifesto = relativo.replace(/_client-reference-manifest\.js$/, "");
    const semPagina = semManifesto.replace(/\/page$/, "").replace(/^page$/, "");
    return semPagina ? `/${semPagina}` : "/";
  }

  function medirArquivo(arquivo) {
    const caminho = join(raizBuild, arquivo);
    if (!existsSync(caminho)) return { bruto: 0, gzip: 0 };
    const conteudo = readFileSync(caminho);
    return { bruto: statSync(caminho).size, gzip: gzipSync(conteudo).length };
  }

  const resultados = listarManifestos(raizApp)
    .filter((caminho) => caminho.endsWith("page_client-reference-manifest.js"))
    .map((caminho) => {
      const manifesto = lerManifesto(caminho);
      const arquivos = new Set(compartilhados);
      for (const modulo of Object.values(manifesto.clientModules ?? {})) {
        for (const item of modulo.chunks ?? []) {
          if (typeof item === "string" && item.endsWith(".js")) {
            arquivos.add(item);
          }
        }
      }
      const medidas = [...arquivos].map(medirArquivo);
      return {
        rota: rotaDoManifesto(caminho),
        arquivos: arquivos.size,
        bruto: medidas.reduce((total, item) => total + item.bruto, 0),
        gzip: medidas.reduce((total, item) => total + item.gzip, 0),
      };
    })
    .sort((a, b) => a.rota.localeCompare(b.rota, "pt-BR"));

  const formatarKb = (bytes) => `${(bytes / 1024).toFixed(1)} kB`;

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(resultados, null, 2));
  } else {
    console.log("| Rota | Arquivos JS | Bruto | Gzip |");
    console.log("| --- | ---: | ---: | ---: |");
    for (const item of resultados) {
      console.log(
        `| \`${item.rota}\` | ${item.arquivos} | ${formatarKb(item.bruto)} | ${formatarKb(item.gzip)} |`,
      );
    }
  }
}
