import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

export const MODEL = "claude-opus-4-6";

let _client: Anthropic | null = null;

export function client(): Anthropic {
  if (!_client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error("ANTHROPIC_API_KEY is not set. Add it to cita/.env.local.");
    }
    _client = new Anthropic({ apiKey });
  }
  return _client;
}

/**
 * Single structured-output call. Returns the validated parsed object.
 * `cacheText` (large, reused case text) is placed first with a cache breakpoint
 * so repeated calls across pipeline layers reuse the cached prefix.
 *
 * Uses the beta structured-outputs API (`beta.messages.parse`), which validates
 * the response against the Zod schema and auto-injects the beta header.
 * Adaptive thinking is enabled for Opus 4.6 (the SDK types lag, hence the cast).
 */
export async function structured<T extends z.ZodType>(opts: {
  schema: T;
  schemaName: string;
  system: string;
  prompt: string;
  cacheText?: string;
  maxTokens?: number;
}): Promise<z.infer<T>> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (opts.cacheText) {
    content.push({
      type: "text",
      text: opts.cacheText,
      cache_control: { type: "ephemeral" },
    });
  }
  content.push({ type: "text", text: opts.prompt });

  const res = await client().beta.messages.parse({
    model: MODEL,
    max_tokens: opts.maxTokens ?? 16000,
    // Adaptive thinking (recommended for Opus 4.6). Cast: SDK 0.70 types only
    // expose enabled/disabled, but the API accepts adaptive.
    thinking: { type: "adaptive" } as unknown as Anthropic.Beta.BetaThinkingConfigParam,
    system: opts.system,
    output_format: betaZodOutputFormat(opts.schema),
    messages: [{ role: "user", content }],
  });

  if (res.parsed_output == null) {
    throw new Error(`Model returned no parseable output for ${opts.schemaName}`);
  }
  return res.parsed_output as z.infer<T>;
}
