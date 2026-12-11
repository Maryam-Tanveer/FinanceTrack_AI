import type { ParseResult } from '../services/ai/parser.service';

export const presentParseResult = ({ source, aiLimitReached, drafts }: ParseResult) => ({
  source,
  aiLimitReached,
  drafts: drafts.map((draft) => ({ ...draft, occurredAt: draft.occurredAt.toISOString() })),
});
