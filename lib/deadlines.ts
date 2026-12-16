const H = 3_600_000;
export interface Deadlines {
  complaintAt: Date;
  /** Reg. 22(d): resolve within 24h, or state a timeframe of at most 48h. */
  regulations: { resolveBy24h: Date; maxBy48h: Date };
  /** Guidelines paras 43 to 45: 48h, then written notice and full resolution within 14 days. */
  guidelines: { firstResponseBy48h: Date; fullyResolvedBy14d: Date };
  /** Earliest dates a complaint to the FCCPC could be sent under each document. */
  earliestEscalation: { underRegulations: Date; underGuidelines: Date; conservative: Date };
}
export function deadlines(complaintAt: Date | string): Deadlines {
  const t = new Date(complaintAt);
  if (Number.isNaN(t.getTime())) throw new Error("Invalid complaint date");
  const add = (h: number) => new Date(t.getTime() + h * H);
  const reg = { resolveBy24h: add(24), maxBy48h: add(48) };
  const gui = { firstResponseBy48h: add(48), fullyResolvedBy14d: add(14 * 24) };
  const underRegulations = reg.maxBy48h, underGuidelines = gui.fullyResolvedBy14d;
  return {
    complaintAt: t, regulations: reg, guidelines: gui,
    earliestEscalation: { underRegulations, underGuidelines, conservative: new Date(Math.max(underRegulations.getTime(), underGuidelines.getTime())) },
  };
}
