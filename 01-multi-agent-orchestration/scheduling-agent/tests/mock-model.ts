import type { LanguageModelV4CallOptions, LanguageModelV4GenerateResult } from '@ai-sdk/provider'
import { MockLanguageModelV4 } from 'ai/test'

const usage = {
  inputTokens: { total: 100, noCache: 100, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 50, text: 50, reasoning: 0 },
}

export type Turn = { text: string }

// A model that plays back a script, one reply per call, and records what it was sent.
export function scriptedModel(turns: Turn[]) {
  let i = 0
  const calls: LanguageModelV4CallOptions[] = []
  const model = new MockLanguageModelV4({
    doGenerate: async (options): Promise<LanguageModelV4GenerateResult> => {
      calls.push(options)
      const turn = turns[i++]
      if (!turn) throw new Error(`Script ran out after ${turns.length} turns.`)
      return {
        content: [{ type: 'text', text: turn.text }],
        finishReason: { unified: 'stop', raw: 'end_turn' },
        usage,
        warnings: [],
      }
    },
  })
  return { model, calls }
}
