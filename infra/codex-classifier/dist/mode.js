import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
// Estado por conversa, compartilhado entre CLI, MCP e processos independentes do hook.
export function resolveMode(sessionId, requested) {
    if (!sessionId)
        return requested ?? "normal";
    const directory = path.join(process.env.CODEX_HOME ?? path.join(os.homedir(), ".codex"), "classifier-modes");
    const filename = path.join(directory, `${createHash("sha256").update(sessionId).digest("hex")}.json`);
    if (requested) {
        fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
        const temporary = `${filename}.${randomUUID()}.tmp`;
        try {
            fs.writeFileSync(temporary, JSON.stringify({ mode: requested, explicitFast: requested === "fast", source: "user-mode-command" }), { mode: 0o600 });
            fs.renameSync(temporary, filename);
        }
        finally {
            fs.rmSync(temporary, { force: true });
        }
        return requested;
    }
    try {
        const state = JSON.parse(fs.readFileSync(filename, "utf8"));
        // Nem o avaliador, nem o contexto, nem um service_tier herdado autorizam fast.
        return state.mode === "fast" && state.explicitFast === true && state.source === "user-mode-command" ? "fast" : "normal";
    }
    catch (error) {
        if (error.code === "ENOENT")
            return "normal";
        throw new Error("Não foi possível ler o modo desta conversa; nenhuma ativação de fast foi presumida.");
    }
}
