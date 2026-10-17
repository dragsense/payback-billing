/** Amount typed against each document, by document id. Blank is "nothing". */
export type TAllocationDrafts = Record<string, string>;

/** Sum of the typed amounts; blanks and non-numbers count as zero. */
export const allocatedTotal = (drafts: TAllocationDrafts) =>
  Object.values(drafts).reduce((sum, amount) => sum + (Number(amount) || 0), 0);
