#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROUTING_AUDITOR, routeAudited, routeTask } from './router.mjs';

export function plan(tasks) {
  if (!Array.isArray(tasks) || !tasks.length || tasks.length > 32) throw new Error('Forneça de 1 a 32 tarefas.');
  const ids = new Set(tasks.map(task => task.id));
  if (ids.size !== tasks.length || tasks.some(task => typeof task.id !== 'string' || !task.id.trim())) throw new Error('IDs de tarefas devem ser únicos e não vazios.');
  const planned = tasks.map(task => {
    const dependsOn = task.dependsOn ?? [];
    if (!Array.isArray(dependsOn) || dependsOn.some(id => !ids.has(id) || id === task.id)) throw new Error(`Dependência inválida em ${task.id}.`);
    return { id: task.id, dependsOn, ...routeTask(task.prompt) };
  });
  const done = new Set(), batches = [];
  while (done.size < planned.length) {
    const ready = planned.filter(task => !done.has(task.id) && task.dependsOn.every(id => done.has(id))).slice(0, 2);
    if (!ready.length) throw new Error('Ciclo nas dependências; nenhuma execução iniciada.');
    batches.push(ready.map(task => task.id));
    ready.forEach(task => done.add(task.id));
  }
  return { maxConcurrentWorkers: 2, tasks: planned, batches, execution: 'preview-only; use run or create_job to execute',
    audited: false, note: 'Prévia local das subtarefas; o turno do coordenador é auditado por Sol 6.1/low no envio pelo T3.' };
}

if (process.argv[1]?.endsWith('/orchestrator.mjs')) {
  const { Engine, readConfig } = await import('./executor.mjs');
  let engine;
  try {
    const [command, ...args] = process.argv.slice(2);
    const config = readConfig();
    const print = value => process.stdout.write(JSON.stringify(value, null, 2) + '\n');
    const input = () => args.length ? args.join(' ') : readFileSync(0, 'utf8');
    if (['status', 'doctor'].includes(command)) {
      const { installedStatus } = await import('./runtime-status.mjs');
      const diagnostics = command === 'doctor' ? await (await import('./doctor.mjs')).diagnose(config) : undefined;
      print({ ...installedStatus(config), routing: { sharedClassifier: true, auditor: ROUTING_AUDITOR, automatic: true },
        diagnostics,
        nativeBinaryExists: existsSync(config.realCodex), roles: config.orchestration,
        commands: ['run <plan.json>', 'jobs', 'inspect <jobId>', 'resume <jobId>', 'cancel <jobId>', 'dashboard'] });
    } else if (command === 'dashboard') {
      const { dashboard } = await import('./dashboard.mjs');
      const panel = await dashboard(config, Number(args[0] ?? 0));
      console.log(panel.url);
      for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => panel.close());
    } else if (['route', 'worker', 'plan'].includes(command)) {
      print(command === 'plan' ? plan(JSON.parse(input()).tasks) : command === 'worker' ? routeTask(input()) : await routeAudited(input()));
    } else if (command === 'gemini') {
      const { runGemini } = await import('./gemini-acp.mjs');
      const effort = args.shift() ?? 'low'; print(await runGemini({ prompt: input(), effort }));
    } else {
      engine = new Engine(config);
      if (command === 'run') {
        const job = engine.create(JSON.parse(args[0] ? readFileSync(args[0], 'utf8') : readFileSync(0, 'utf8')));
        await engine.dispatch(job.id); print(engine.status(job.id));
      } else if (command === 'jobs') print(engine.list(args[0] ? { cwd: args[0] } : {}));
      else if (command === 'inspect') print(engine.status(args[0]));
      else if (command === 'dispatch') print(await engine.dispatch(args[0]));
      else if (command === 'resume') print(await engine.resume(args[0]));
      else if (command === 'cancel') print(engine.cancel(args[0]));
      else if (command === 'accept') print(engine.accept(args[0], JSON.parse(args.slice(1).join(' '))));
      else if (['retry', 'reject'].includes(command)) print(engine[command](args[0], JSON.parse(args.slice(1).join(' '))));
      else throw new Error('Use status, doctor, run <plan.json>, jobs, inspect <jobId>, resume, cancel ou dashboard.');
    }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { engine?.close(); }
}
