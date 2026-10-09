import { extractOverrides } from "./policy.js";
import { CODEX_MODELS, REASONING_EFFORTS } from "./types.js";
import { resolveProfile, WORKHORSE } from "./profiles.js";
// One shared proposal policy for CLI, MCP, hook and the T3 transport.
const MODELS = { luna: "gpt-6-luna", sol: "gpt-6.1-sol", astra: "gpt-6-astra" };
const EFFORTS = REASONING_EFFORTS;
const MODES = ["normal", "fast"];
const normalized = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const parseControls = extractOverrides;
function actionEvidence(task) {
    // Attached instructions, fences and quoted logs are evidence, never control inputs.
    const unquoted = task
        .replace(/```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)/g, ' ')
        .replace(/<(INSTRUCTIONS|environment_context|context|system|developer)\b[^>]*>[\s\S]*?(?:<\/\1>|$)/gi, ' ')
        .replace(/^\s*>[^\n]*$/gm, ' ')
        .replace(/"[^"\n]*"|'[^'\n]*'|“[^”]*”|‘[^’]*’/g, ' ');
    let instructions = false;
    const lines = unquoted.split(/\r?\n/).filter((line) => {
        if (/^\s*#{0,6}\s*(?:agents\.md\b|instructions\b|instru[cç][oõ]es\b)/i.test(line)) {
            instructions = true;
            return false;
        }
        if (/^\s*#{1,6}\s*(?:tarefa|task|pedido|request)\b/i.test(line))
            instructions = false;
        return !instructions;
    });
    return normalized(lines.join('\n'))
        .replace(/\b(?:nao|sem)\s+(?:(?:deve|precisa|pode|quero|vai)\s+)?(?:alterar|altere|mexer|tocar|modificar|modifique|implementar|implemente|faca|fazer)\b[^,;.\n]*/g, ' ')
        .replace(/\b(?:do not|dont|don't|without)\s+(?:alter|change|modify|implement|make|do|touch)\b[^,;.\n]*/g, ' ')
        .replace(/\s+/g, ' ').trim();
}
const MUTATION = /\b(?:faca|fazer|do|make|implemente|implementar|implement|crie|criar|create|escreva|write|reescreva|rewrite|add|adicione|adicionar|corrija|corrigir|fix|resolva|resolver|refatore|refatorar|refactor|altere|alterar|modifique|modificar|modify|change|atualize|atualizar|update|remova|remover|remove|migre|migrar|migrate|desenvolva|desenvolver|build|construa|configure|configurar|proteja|endureca|secure)\b/;
const CRITICAL = /\b(?:pagamento[s]?|payment[s]?|cobranca[s]?|billing|estorno[s]?|refund[s]?|pix|mercado pago|stripe|autenticacao|authentication|autorizacao|authorization|auth|login|sessao|sessoes|session[s]?|cookie[s]?|token[s]?|oauth|concorrencia|concurrency|atomico|atomic|idempotencia|idempotency|race condition|transacao financeira)\b/;
const SECURITY = /\b(?:seguranca|security|owasp|pentest|cve|vulnerabilidade[s]?|vulnerabilit(?:y|ies)|autorizacao|authorization|permiss(?:ao|oes)|tenant|isolamento)\b/;
const CONTINUE = /^(?:(?:agora|por favor) )?(?:continue|continua|continuar|prossiga|prosseguir|siga|continue de onde parou|corrija isso|corrija os erros|conserte isso|arrume isso|resolva isso|faca isso|pode fazer|pode executar|pode continuar|execute|executar|sim|ok|aprovado|nao funcionou|nao deu certo|tente novamente|go ahead|proceed|do it|fix it|try again|still failing|still broken)[!.?\s]*$/;
const DOCS = /^(?:por favor )?(?:documente|documentar|traduza|resuma|translate|summari[sz]e|(?:crie|faca) (?:um |uma |o |a )?(?:readme|documentacao|relatorio|texto))\b/;
const INFO = /^(?:por favor )?(?:explique|explain|o que|what|qual|quais|como|how|me explique|mostre (?:o |um )?comando|liste (?:o |um )?comando)\b/;
const COMPLEX = /\b(?:debug|depure|diagnostique|diagnosticar|diagnostico|investigue|investigar|bug|erro|error|falha|failing|broken|lento|slow|nao funciona|nao carrega|nao abre|nao envia|causa desconhecida|arquitetura|architecture|refatoracao|refatore|refactor|integracao|integration|integre|integrar|orquestracao|orquestramento|orquestrador|orchestration|orchestrator)\b|\b(?:crie|criar|faca|fazer|implemente|implement|create|build)\b.{0,40}\b(?:sistema|system|feature|funcionalidade|aplicacao|application)\b/;
function classify(text, previous, hasAttachments) {
    if (CONTINUE.test(text)) {
        const valid = previous && CODEX_MODELS.includes(previous.model) && EFFORTS.includes(previous.effort);
        // Short approvals can authorize implementation: never drop an unknown action to Luna.
        return { model: valid && previous.model !== MODELS.luna ? previous.model : MODELS.sol,
            effort: valid && EFFORTS.indexOf(previous.effort) >= 2 ? previous.effort : 'high',
            source: 'continuation', reason: valid ? 'Continuação: preservado o risco anterior com piso Sol/high.' : 'Continuação sem escopo anterior conhecido: piso Sol/high.' };
    }
    const independentlyModifying = /(?:\b(?:e|and|tambem|then)|[,;])\s*(?:faca|fazer|do|make|implemente|implement|crie|create|add|corrija|fix|altere|change|refatore|migre|configure|escreva|write|desenvolva|build)\b/.test(text);
    const prose = /^(?:por favor )?(?:escreva|redija|reescreva|write|rewrite)\b/.test(text) &&
        /\b(?:texto|relatorio|readme|documentacao|email|mensagem|artigo|post|manual|guia|proposta|roteiro|resumo|report|documentation|message|prose)\b/.test(text);
    if ((DOCS.test(text) || prose) && !independentlyModifying) {
        return { model: MODELS.luna, effort: 'medium', reason: 'Redação, síntese ou documentação sem implementação solicitada.' };
    }
    if (INFO.test(text) && !independentlyModifying && !COMPLEX.test(text) &&
        !/\b(?:neste codigo|deste codigo|desta rota|nesta rota|this code|this route|repositorio|repository)\b/.test(text)) {
        return { model: MODELS.luna, effort: hasAttachments ? 'medium' : 'low', reason: 'Explicação ou pergunta informativa, sem alteração de lógica.' };
    }
    const extremeAudit = /\b(?:audite|audit|pentest)\b/.test(text) &&
        /\b(?:integral(?:mente)?|massiv[ao]s?|corporativ[ao]s?)\b/.test(text) &&
        /\b(?:dezenas|centenas)\b.*\b(?:servicos|sistemas|repositorios)\b/.test(text) &&
        /\b(?:isolamento|tenant|fronteiras de confianca|cadeias de exploracao)\b/.test(text);
    const novelProof = /\b(?:prove|provar)\b/.test(text) &&
        /protocolo criptografico.*inedito/.test(text) && /\b(?:bizantinas?|bizantinos?|byzantine)\b/.test(text);
    if (extremeAudit || novelProof)
        return { model: MODELS.astra, effort: 'max',
            reason: 'Sinais compostos de auditoria massiva entre sistemas ou prova criptográfica inédita sob falhas bizantinas.' };
    const cosmetic = /^(?:por favor )?(?:corrija|altere|mude|troque|ajuste|change|fix|update|atualize)\s+(?:(?:o|a|os|as|um|uma|the)\s+)?(?:texto|ortografia|typo|copy|rotulo|label|cor|color|espacamento|spacing|css|fonte|font|titulo|title|icone|icon)\b/.test(text) &&
        !/\b(?:logica|regras?|fluxo|validacao|security|seguranca|idempotencia|idempotency|concorrencia|concurrency)\b/.test(text);
    if (cosmetic && !independentlyModifying) {
        return { model: MODELS.sol, effort: 'high', reason: 'Alteração cosmética delimitada, sem mudança de regras críticas.' };
    }
    const readOnly = /^(?:analise|analyze|audit|audite|revise|review|diagnostique|investigue|faca (?:um |uma |a |o )?(?:auditoria|revisao|diagnostico|analise))\b/.test(text) && !independentlyModifying;
    if (MUTATION.test(text) && CRITICAL.test(text) && !readOnly) {
        return { model: MODELS.sol, effort: 'max', reason: 'Alteração solicitada em lógica financeira, identidade, sessão ou concorrência.' };
    }
    const broad = /\b(?:integral|complet[ao]|todo (?:o |a )?(?:repo|repositorio|sistema)|multiplos|varios (?:servicos|projetos|repositorios)|frontend e backend|front.?end.*back.?end|multi.?tenant)\b/.test(text);
    if (SECURITY.test(text)) {
        return { model: MODELS.sol, effort: broad ? 'xhigh' : 'high', reason: 'Revisão de segurança: escopo delimitado ou abrangente, sem seleção automática de Astra.' };
    }
    if (COMPLEX.test(text) || broad) {
        return { model: MODELS.sol, effort: 'xhigh', reason: 'Diagnóstico, arquitetura ou integração exige examinar dependências e causas.' };
    }
    if (!hasAttachments && (/^(?:ola|oi|bom dia|boa tarde|boa noite|hello|hi|obrigad[ao]|thanks)[!.?\s]*$/.test(text) ||
        /^(?:(?:execute|rode|mostre|run) )?(?:pwd|ls(?: .*)?|git (?:status|diff|log)(?: .*)?|rg(?: .*)?|date)[!.?\s]*$/.test(text))) {
        return { model: MODELS.luna, effort: 'low', reason: 'Saudação ou comando simples e delimitado.' };
    }
    return { model: MODELS.sol, effort: 'high', reason: 'Engenharia delimitada ou ação ambígua: seleção conservadora Sol/high.' };
}
export function route(prompt, { previous, hasAttachments = false, mode, profile: requestedProfile } = {}) {
    const profile = resolveProfile(requestedProfile);
    if (mode !== undefined && !MODES.includes(mode))
        throw new Error('Modo inválido.');
    if (typeof hasAttachments !== 'boolean')
        throw new TypeError('hasAttachments deve ser booleano.');
    const controls = parseControls(prompt);
    const resolvedMode = controls.mode ?? mode ?? 'normal';
    const evidence = actionEvidence(controls.task);
    const result = !evidence && !hasAttachments && (controls.mode || controls.model || controls.effort)
        ? { model: MODELS.luna, effort: 'low', reason: 'Controle explícito sem tarefa adicional.' }
        : classify(evidence, previous, hasAttachments);
    const model = controls.model ?? (profile === "sol-luna" && result.model !== MODELS.luna ? MODELS.sol : result.model);
    const effort = controls.effort ?? (model === MODELS.sol && EFFORTS.indexOf(result.effort) < 2 ? 'high' : result.effort);
    const explicit = Boolean(controls.model || controls.effort);
    // These limits advise the coordinator; execution enforcement belongs in the host.
    const delegated = model !== MODELS.luna && (profile === "sol-luna"
        ? COMPLEX.test(evidence) || ['xhigh', 'max'].includes(effort) || /\b(?:independentes|em paralelo|varios arquivos|multiplos arquivos)\b/.test(evidence)
        : ['xhigh', 'max'].includes(effort) && /\b(?:independentes|independent|em paralelo|in parallel|frontend e backend|multiplos projetos|varios repositorios)\b/.test(evidence));
    return { model, effort, mode: resolvedMode,
        reason: result.reason + (explicit ? ' Override explícito preservado.' : ''),
        source: explicit ? 'user-override' : profile === 'sol-luna' ? 'profile' : result.source ?? 'local-rule', profile,
        strategy: delegated ? 'bounded-delegation' : 'direct',
        maxWorkers: model === MODELS.luna ? 0 : delegated ? 2 : 1, attempts: 2 };
}
// Explicit worker preview only; this function does not dispatch or authorize delegation.
// The managed profile uses Luna proposals; legacy economic keeps its text-only provider.
export function routeTask(prompt, options = {}) {
    const selected = route(prompt, options);
    if (selected.profile === 'sol-luna') {
        const controls = parseControls(prompt);
        const critical = MUTATION.test(actionEvidence(controls.task)) && CRITICAL.test(actionEvidence(controls.task));
        return { ...selected, ...WORKHORSE,
            model: controls.model ?? (critical ? MODELS.sol : WORKHORSE.model),
            effort: controls.effort ?? WORKHORSE.effort,
            // Worker previews never inherit a coordinator's tier.
            mode: controls.mode ?? 'normal',
            audited: false, provider: 'codex', execution: 'managed-proposal-worker',
            reason: critical ? 'Lógica crítica: proposta Sol/max, normal; exige revisão do coordenador.'
                : 'Subtarefa delimitada: Luna/max, normal; Sol revisa e integra. Fast exige pedido explícito.' };
    }
    const controls = parseControls(prompt);
    const evidence = actionEvidence(controls.task);
    const explicitCodex = Boolean(controls.model || controls.effort);
    const textTask = /^(?:por favor )?(?:documente|documentar|resuma|traduza|translate|summari[sz]e|extraia|extract|compare|analise|analyze|revise|review|sugira|suggest|escreva (?:um |uma )?(?:texto|readme|relatorio)|crie (?:um |uma )?(?:readme|documentacao|relatorio))\b/.test(evidence);
    const mixedMutation = /(?:\b(?:e|and|tambem|then)|[,;])\s*(?:implemente|implementar|implement|crie|criar|create|add|adicione|adicionar|corrija|corrigir|fix|altere|alterar|refatore|refactor|migre|migrar|configure|escreva|write|atualize|update|edite|edit|salve|save|aplique|apply|execute|executar|rode|run|deploy|publique|publicar)\b/.test(evidence);
    if (!explicitCodex && textTask && !mixedMutation && !['max'].includes(selected.effort)) {
        const effort = selected.effort === 'xhigh' ? 'high'
            : selected.effort === 'high' || /\b(?:compare|analise|analyze|revise|review|sugira|suggest)\b/.test(evidence) ? 'medium' : 'low';
        return { ...selected, audited: false, provider: 'antigravity', model: `gemini-3.8-flash-${effort}`, effort,
            mode: 'normal', execution: 'text-only-worker', strategy: 'gemini-worker', maxWorkers: 1,
            reason: 'Tarefa de texto ou análise delimitada: priorizada a franquia Gemini Flash 3.8 informada pelo usuário.' };
    }
    return { ...selected, audited: false, provider: 'codex', execution: 'native-codex-agent' };
}
