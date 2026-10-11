"""Use the installed FCC adapter without storing or printing provider keys.

The credentials command is a private pipe consumed by the Node gateway, never
a diagnostic command. Native Codex obtains its local proxy token from FCC's
own credential helper.
"""
import json
import os
import sys
from pathlib import Path

from free_claude_code.config.loader import ManagedConfigStore, get_settings
from free_claude_code.config.paths import managed_env_path
from free_claude_code.config.server_urls import local_proxy_root_url

CONFIG = json.loads(Path(os.environ['T3_ORCHESTRATOR_CONFIG']).read_text())
ALLOWED = CONFIG['models']
DEFAULT = CONFIG.get('defaultModel', ALLOWED[0])
SMALL = CONFIG.get('auditorModel', ALLOWED[1])


def main():
    command = sys.argv[1]
    if command == 'init':
        # Installation never overwrites an existing FCC provider credential.
        env_path = managed_env_path()
        if not env_path.exists():
            env_path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            env_path.write_text(
                'HOST=127.0.0.1\nPORT=8082\nFCC_OPEN_BROWSER=false\n'
                'PROXY_AUTH_ENABLED=true\nANTHROPIC_AUTH_TOKEN=' + __import__('secrets').token_urlsafe(32)
                + '\nMODEL=' + ALLOWED[0]
                + '\nMODEL_HAIKU=' + SMALL
                + '\nMODEL_SONNET=' + ALLOWED[0]
                + '\nMODEL_OPUS=' + ALLOWED[0]
                + '\nMODEL_FALLBACKS=\nFCC_CUSTOM_PROVIDERS='
                + json.dumps([CONFIG['anonymousProvider']]) + '\n',
            )
            env_path.chmod(0o600)
        # Make the custom definition available while migrating a first-run
        # config that may already contain its model reference.
        setup_env = dict(os.environ, FCC_CUSTOM_PROVIDERS=json.dumps([CONFIG['anonymousProvider']]))
        ManagedConfigStore().initialize(env=setup_env)
        store = ManagedConfigStore()
        snapshot = store.read(env=setup_env)
        values = dict(snapshot.managed)
        providers = json.loads(values.get('FCC_CUSTOM_PROVIDERS', '[]'))
        definition = CONFIG['anonymousProvider']
        providers = [p for p in providers if p['provider_id'] != definition['provider_id']] + [definition]
        values.update(FCC_CUSTOM_PROVIDERS=json.dumps(providers), MODEL=DEFAULT,
                      MODEL_HAIKU=SMALL, MODEL_SONNET=DEFAULT, MODEL_OPUS=DEFAULT, MODEL_FALLBACKS='')
        store.commit(values)
        print(json.dumps({'initialized': True}))
    elif command == 'credentials':
        settings = get_settings()
        # stdout remains inside a private child-process pipe; do not log it.
        print(json.dumps({'token': settings.proxy_auth_token, 'nvidiaConfigured': bool(settings.nvidia_nim_api_key)}))
    elif command == 'status':
        settings = get_settings()
        print(json.dumps({'anonymousAvailable': True, 'nvidiaConfigured': bool(settings.nvidia_nim_api_key), 'gateway': local_proxy_root_url(settings),
                          'fallbacksConfigured': bool(settings.model_fallbacks)}))
    elif command == 'catalog':
        from free_claude_code.harnesses.codex_model_catalog import build_codex_model_catalog
        from free_claude_code.cli.launchers.catalog_http import fetch_proxy_model_catalog
        settings = get_settings()
        available = fetch_proxy_model_catalog(local_proxy_root_url(settings), settings.proxy_auth_token)
        models = []
        for ref in ALLOWED:
            model = next((m for m in available.models if m.provider_model_ref == ref), None)
            if model is None:
                raise ValueError('Configured FCC model is missing from its catalog; no fallback')
            models.append(model)
        catalog = build_codex_model_catalog(models)
        destination = Path(CONFIG['catalogPath'])
        destination.parent.mkdir(parents=True, exist_ok=True)
        temporary = destination.with_suffix('.tmp')
        temporary.write_text(json.dumps(catalog))
        temporary.chmod(0o600)
        temporary.replace(destination)
        print(json.dumps({'models': [m.wire_slug for m in models]}))
    else:
        raise ValueError('Unknown bridge command')


if __name__ == '__main__':
    main()
