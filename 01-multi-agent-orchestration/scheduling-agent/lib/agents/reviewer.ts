import { Output, ToolLoopAgent, type LanguageModel } from 'ai'
import { z } from 'zod'
import type { FairnessStats } from '../fairness'
import { SPECIALIST_MODEL } from '../models'

export const fairnessReport = z.object({
  findings: z.array(
    z.object({
      severity: z.enum(['concern', 'note']),
      employeeId: z.string(),
      message: z.string().describe('One sentence, with the numbers that support it.'),
    }),
  ),
  summary: z.string().describe('Two sentences at most.'),
})

// The fairness reviewer: a separate model call with its own short instructions and no tools.
export function createFairnessReviewer(model: LanguageModel) {
  return new ToolLoopAgent({
    id: 'fairness-reviewer',
    model,
    instructions: `You review a bookstore's staff calendar for fairness.
You receive shift counts for each person: this week and the four weeks before it.
Raise a "concern" when one regular employee carries clearly more closings or weekend shifts than the others, or when on-call staff fill shifts while regulars sit well under their limit. Raise a "note" for smaller imbalances.
Cite the counts. Do not suggest changes that break a weekly limit.
If the week looks even, return no findings and say so in the summary.`,
    output: Output.object({ schema: fairnessReport }),
  })
}

export async function reviewFairness(stats: FairnessStats[], model: LanguageModel = SPECIALIST_MODEL) {
  const { output } = await createFairnessReviewer(model).generate({ prompt: JSON.stringify(stats) })
  return output
}
