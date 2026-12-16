import { writeFileSync } from "node:fs";
const REG = "https://fccpc.gov.ng/wp-content/uploads/2025/11/Digital-Electronic-Online-or-Non-Traditional-Consumer-Lending-Regulations-2025.pdf";
const GUI = "https://fccpc.gov.ng/wp-content/uploads/2025/11/DEON-Consumer-Lending-Guidelines-2025.pdf";
const R = (id: string, title: string, source: string, section: string, quote: string, url: string, applies_when: string) =>
  ({ id, title, source, section, quote, url, applies_when, verified_by: "", verified_on: "" });
const SRC = "DEON Consumer Lending Regulations 2025";
const GSRC = "DEON Consumer Lending Guidelines 2025";
const rules = [
  R("deon-21a","Lenders must follow the Data Protection Act",SRC,"Reg. 21(a)","the Lender/Service Provider shall comply with the requirements of the Nigeria Data Protection Act, 2023 and any subsidiary enactment thereunder",REG,"Lender uses personal data, including contacts' data, of borrowers or third parties"),
  R("deon-21b","Right to a statement of your loan history",SRC,"Reg. 21(b)","every consumer shall be entitled to request and obtain a statement containing a statement or history of utilisation of the Services within 24 (twenty-four) hours from the consumer's demand",REG,"Borrower asks for a statement of account or loan history"),
  R("deon-form001-contacts","Lenders confirm apps do not access contacts, call logs or photos",`${SRC}, Schedule 1 Form 001 (item 15); ${GSRC}, Annexure 1 Form 001 (item 16)`,"Schedule 1, Form 001, item 15; Guidelines Annexure 1, Form 001, item 16","Confirm that the Apps to be deployed are not designed to and will not have access to consumer call logs, contacts and photos/gallery",REG,"Lender app requests or uses the borrower's contacts, call logs or photos"),
  R("deon-18a","Fair treatment without exploitation or bias",SRC,"Reg. 18(a)","treat each and every consumer equitably and fairly without discrimination, exploitation or bias",REG,"Lender's conduct towards the borrower appears unfair, exploitative or abusive"),
  R("deon-17a","Costs and terms must be disclosed before the loan",SRC,"Reg. 17(a)","fully disclosed to consumers before any transaction is completed, and that such terms are made available to the consumers in clear, legible and simple English Language",REG,"Interest, fees or repayment terms were not clearly shown before borrowing"),
  R("deon-19f","No fees for products you did not request",SRC,"Reg. 19(f)","not charge fees for issuance and renewal of products and Services which have not been requested by the consumer",REG,"A fee was charged for something the borrower did not ask for"),
  R("deon-19h","Loans only on an opt-in basis",SRC,"Reg. 19(h)","automatic or pre-authorized lending is strictly prohibited",REG,"A loan was given or rolled over without the borrower actively requesting it"),
  R("deon-25-4","Only approved lenders may lend digitally",SRC,"Reg. 25(4)","in the case of a digital lender, the Lender must be duly registered and licensed by the Commission",REG,"Lender is not found on the FCCPC register"),
  R("deon-22","Complain to the lender first; 24 to 48 hour resolution",SRC,"Reg. 22(d)","complaints are addressed and resolved within 24 (twenty-four) hours from the receipt of such complaints",REG,"Borrower is making or has made a complaint to the lender"),
  R("deon-guidelines-43-45","48 hours, then 14 days, then escalate to the FCCPC",GSRC,"Paras 43 to 45","the consumer shall first lodge the complaint with the business providing the service. The business shall take all reasonable steps to resolve the same within forty-eight (48) hours of receipt.",GUI,"Timing of a complaint to the lender and when it can be escalated"),
  R("deon-26","You can seek redress from the FCCPC",SRC,"Reg. 26(1) and (2)","Consumers affected by violations of these Regulations shall have the right to seek redress through the Commission's established complaint resolution mechanisms.",REG,"Borrower wants to escalate a complaint to the regulator"),
  R("deon-27","Sanctions for breaking the Regulations",SRC,"Reg. 27(1)","liable to sanctions, which may include fines, suspension of operations, or delisting of their registration, or revocation of approval",REG,"Explaining what regulators can do if a lender breaks the rules"),
];
writeFileSync("rules/rules.json", JSON.stringify(rules, null, 2) + "\n");
// verbatim check
import { readFileSync } from "node:fs";
const norm = (s: string) => s.replace(/[’‘]/g, "'").replace(/\s+/g, " ").toLowerCase();
const txt = { [REG]: norm(readFileSync("sources/deon/Digital-Electronic-Online-or-Non-Traditional-Consumer-Lending-Regulations-2025.txt","utf8")), [GUI]: norm(readFileSync("sources/deon/DEON-Consumer-Lending-Guidelines-2025.txt","utf8")) } as Record<string,string>;
for (const r of rules) console.log(txt[r.url].includes(norm(r.quote)) ? "OK  " : "MISS", r.id, r.quote.split(/\s+/).length+"w");
