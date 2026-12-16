import { listRules } from "./rules";
export const REGISTER_URL = "https://fccpc.gov.ng/registration-of-digital-money-lenders/approvals-of-dmls/";

/** Official sources linked from the site footer, taken from the verified rule library. */
export function siteSources() {
  const rules = listRules();
  const url = (id: string) => rules.find((r) => r.id === id)?.url ?? REGISTER_URL;
  return [
    { label: "FCCPC register of lenders", href: REGISTER_URL },
    { label: "DEON Regulations 2025", href: url("deon-21a") },
    { label: "DEON Guidelines 2025", href: url("deon-guidelines-43-45") },
    { label: "Data Protection Act 2023", href: url("ndpa-lawful-basis") },
  ];
}
