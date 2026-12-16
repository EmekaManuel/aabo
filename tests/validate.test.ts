import { describe, it, expect } from "vitest";
import { validateMatches } from "../lib/validate";
import { buildLibrary } from "../lib/rules";

const lib = buildLibrary([
  { id: "deon-21a", title: "Lenders must follow the Data Protection Act", source: "s", section: "Reg. 21(a)", quote: "q", url: "https://x", applies_when: "Lender uses personal data of third parties", verified_by: "T", verified_on: "2026-12-16" },
  { id: "unverified-1", title: "Unverified", source: "s", section: "x", quote: "q", url: "https://x", applies_when: "anything", verified_by: "", verified_on: "" },
]);
const rules = lib.listRules().map((r) => ({ id: r.id, title: r.title, applies_when: r.applies_when }));
const incidents = [
  { id: "i1", categories: ["contact_shaming"], summary: "Message to Mrs Okafor calls the borrower a thief and mentions ₦13,000." },
  { id: "i2", categories: ["excessive_contact"], summary: "9 calls from 0805 111 2233 on 2026-12-14." },
];
const run = (m: object[]) => validateMatches(m as never, incidents, rules, lib.isKnown);

describe("rule_match validation (step 6)", () => {
  it("keeps a valid match", () => {
    const r = run([{ incident_ids: ["i1"], rule_id: "deon-21a", reason: "The message to a contact may involve the lender using personal data of a third party." }]);
    expect(r.kept).toHaveLength(1);
    expect(r.dropped).toHaveLength(0);
  });
  it("drops an unknown rule id (invented law)", () => {
    const r = run([{ incident_ids: ["i1"], rule_id: "deon-99z", reason: "May apply." }]);
    expect(r.dropped[0].why).toMatch(/unknown or unverified/);
  });
  it("drops an unverified rule id", () => {
    expect(run([{ incident_ids: ["i1"], rule_id: "unverified-1", reason: "May apply." }]).kept).toHaveLength(0);
  });
  it("drops matches with no known incident, and filters unknown incident ids", () => {
    expect(run([{ incident_ids: ["zzz"], rule_id: "deon-21a", reason: "May apply." }]).dropped[0].why).toMatch(/no known incident/);
    expect(run([{ incident_ids: ["i1", "zzz"], rule_id: "deon-21a", reason: "May apply." }]).kept[0].incident_ids).toEqual(["i1"]);
  });
  it("drops reasons that add numbers not in the inputs", () => {
    expect(run([{ incident_ids: ["i2"], rule_id: "deon-21a", reason: "Calls made 63 times may apply." }]).dropped[0].why).toMatch(/number not in inputs: 63/);
    expect(run([{ incident_ids: ["i1"], rule_id: "deon-21a", reason: "See section 21(a) which may apply." }]).dropped[0].why).toMatch(/number/);
  });
  it("accepts numbers that are in the incident summaries", () => {
    expect(run([{ incident_ids: ["i2"], rule_id: "deon-21a", reason: "The 9 calls may be excessive." }]).kept).toHaveLength(1);
    expect(run([{ incident_ids: ["i1"], rule_id: "deon-21a", reason: "A demand for ₦13,000 appears alongside the message." }]).kept).toHaveLength(1);
  });
  it("drops reasons that introduce names not in the inputs", () => {
    expect(run([{ incident_ids: ["i1"], rule_id: "deon-21a", reason: "The message to Mr Adeyemi may apply." }]).dropped[0].why).toMatch(/name not in inputs: adeyemi/);
  });
  it("allows names from the inputs and sentence-initial capitals", () => {
    expect(run([{ incident_ids: ["i1"], rule_id: "deon-21a", reason: "Mrs Okafor received it. This may apply." }]).kept).toHaveLength(1);
  });
  it("treats possessives of known names as known", () => {
    const inc = [{ id: "i1", categories: ["threat"], summary: "Message says Chidi Eze must pay." }];
    const r = validateMatches([{ incident_ids: ["i1"], rule_id: "deon-21a", reason: "Chidi Eze's data may be used." }], inc, rules, lib.isKnown);
    expect(r.kept).toHaveLength(1);
  });
  it("drops forbidden wording about the lender", () => {
    expect(run([{ incident_ids: ["i1"], rule_id: "deon-21a", reason: "This conduct is illegal." }]).dropped[0].why).toMatch(/forbidden/);
    expect(run([{ incident_ids: ["i1"], rule_id: "deon-21a", reason: "The lender is a fraudster." }]).dropped).toHaveLength(1);
  });
});
