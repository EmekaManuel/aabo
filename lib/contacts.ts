/** Official contact points. Only addresses taken from an official text are filled in here. */
export const FCCPC_EMAIL = "lenderstaskforce@fccpc.gov.ng"; // DEON Regulations, Reg. 26(2), verbatim
// NDPC: ndpc.gov.ng returns 403 to automated clients, so its complaints channel is NOT verified.
// Secondary sources list info@ndpc.gov.ng as the general contact. The NDPC letter therefore has an editable "send to" field.
export const NDPC_GENERAL_HINT = "info@ndpc.gov.ng is listed as the NDPC's general contact address by secondary sources. Check ndpc.gov.ng for its current complaints channel before sending.";
// Support line: NOT verified (the Yaba hospital's site lists numbers but does not label any as a crisis or emergency line). Omitted on purpose.
export const SUPPORT_LINE: { name: string; number: string; source: string } | null = null;
