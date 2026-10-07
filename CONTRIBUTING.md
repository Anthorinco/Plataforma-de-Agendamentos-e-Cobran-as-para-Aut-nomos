# Manutenção e contribuição

Comece por [README](README.md), [desenvolvimento](docs/DESENVOLVIMENTO.md) e [arquitetura](docs/ARQUITETURA.md). Confira `git status` antes de editar e preserve o trabalho de outras pessoas.

## Onde fazer mudanças

1. Localize a rota em `src/app/` e siga as ações/consultas até o módulo responsável.
2. Coloque regras no domínio existente. Páginas compõem a interface; componentes não devem duplicar regras de reserva, preço ou permissão.
3. Use contratos e esquemas existentes. Na interface, trate os dois resultados de `ResultadoAction`: sucesso e erro.
4. Reaproveite `src/componentes/ui/` e as convenções visuais atuais. Componentes exclusivos ficam no módulo.
5. Atualize o guia correspondente se alterar configuração, fluxo ou responsabilidade de uma pasta.

Os arquivos de domínio usam português e nomes em kebab-case. Preserve a organização existente (`acoes.ts`, `consultas.ts`, `contratos.ts`, `esquemas.ts`, `regras.ts`) quando a responsabilidade exigir esses arquivos; não crie arquivos vazios por padrão.

Componentes compartilhados ficam na pasta funcional correspondente (`publico/`, `tema/`, `metricas/`, `landing/` ou `painel/`). Testes unitários ficam na área correspondente em `testes/unitarios/`, conforme o [mapa de testes](testes/README.md). Prefira o alias `@/` nos imports do código da aplicação para evitar dependência da profundidade dessas pastas. Consulte [Organização](docs/ORGANIZACAO.md) antes de mover arquivos ou limpar gerados.

## Mudanças sensíveis

Em reservas, assinaturas, autorização e notificações, leia o fluxo completo antes de alterar. Preserve centavos inteiros, fusos, autorização no servidor, transações, idempotência e filas persistentes.

Migrações aplicadas não são reescritas ou apagadas. Acrescente uma migração, revise o SQL e considere a compatibilidade com dados existentes. Código em `src/gerado/` é regenerado pelo Prisma.

## Validação e revisão

- Rode `npm run lint` e `git diff --check` como verificação básica.
- Se mudar uma regra, escolha testes existentes relacionados; evite executar toda a bateria sem necessidade.
- Use build, integração ou E2E quando a mudança exigir essa evidência. `npm run check` é uma verificação ampla, não o comando padrão para edição de documentação.
- Revise links dos documentos e referências quando mover arquivos.
- Descreva o problema, a mudança, as verificações executadas e as limitações no PR.

Não versione `.env*` privados, `.keys/`, estado autenticado de navegador ou dumps. O `.env.example` contém somente nomes e valores ilustrativos. Não remova assets ou ferramentas só porque parecem antigos: confirme os consumidores, incluindo rotas por convenção, configurações e scripts.

## Documentação

Guias atuais ficam em `docs/`. Contexto datado fica em `docs/historico/`, com indicação de que não comprova o estado atual. O README é a entrada de novos colaboradores; mantenha seus links funcionais.

Registre evidência local separadamente de banco aplicado, webhook recebido, entrega real de mensagem e comportamento publicado. Um comando executado em outro momento ou um checklist marcado não comprova a versão atual.
