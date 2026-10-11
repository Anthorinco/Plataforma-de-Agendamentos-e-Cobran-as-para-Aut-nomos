// OVHcloud anonymous access: no account, API key or paid fallback.
// Both models passed a synthetic tool-call request without Authorization.
export const PROVIDER_ID = 'custom_8d8121a2d5c84fc39ac95f6d9f6d5601';
export const HEAVY = `${PROVIDER_ID}/Qwen3.5-397B-A17B`;
export const LIGHT = `${PROVIDER_ID}/Qwen3.8-27B`;
export const KIMI = 'nvidia_nim/moonshotai/kimi-k3';
export const NEMOTRON = 'nvidia_nim/nvidia/nemotron-3-super-120b-a12b';
export const MODELS = Object.freeze([NEMOTRON, KIMI, HEAVY, LIGHT]);
export const EFFORTS = Object.freeze(['low', 'medium', 'high', 'xhigh', 'max']);
export const AUDITOR = Object.freeze({ model: NEMOTRON, effort: 'low' });
export const WORKER = Object.freeze({ model: NEMOTRON, effort: 'high', mode: 'normal' });
export function familyFor(model) {
  return model?.startsWith(`${PROVIDER_ID}/`) ? { heavy: HEAVY, light: LIGHT, provider: 'ovh-anonymous' }
    : { heavy: NEMOTRON, light: NEMOTRON, provider: 'nvidia-nim' };
}
