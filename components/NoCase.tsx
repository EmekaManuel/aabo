import Link from "next/link";
import { btnPrimary, card } from "./ui";
export function NoCase() {
  return (
    <div className={card}>
      <h1 className="font-serif text-2xl">No case yet</h1>
      <p className="mt-2 text-sm opacity-70">Aabo keeps nothing between visits, so there is nothing to show until you add screenshots.</p>
      <Link href="/" className={`${btnPrimary} mt-4`}>Start a case</Link>
    </div>
  );
}
