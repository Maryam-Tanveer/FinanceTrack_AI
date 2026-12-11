import type { ParseResult } from '../services/ai/parser.service';

export const presentParseResult = ({ source, drafts }: ParseResult) => ({
  source,
  drafts: drafts.map((draft) => ({ ...draft, occurredAt: draft.occurredAt.toISOString() })),
});
