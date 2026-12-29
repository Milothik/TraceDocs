// Credentials for the opt-in Next evaluator must never enable classic billing
// (or vice versa). Absence of either key or ceiling leaves inference disabled.
export function nextConfig(env) {
  const ceiling = env.TRACEDOCS_NEXT_JEV_MAX_CALLS ?? '';
  const key = env.TRACEDOCS_NEXT_JEV_API_KEY?.trim();
  return {
    apiKey: key || undefined,
    jevCeiling: key && /^[1-9]\d{0,3}$/.test(ceiling) && Number(ceiling) <= 5000 ? Number(ceiling) : 0
  };
}
