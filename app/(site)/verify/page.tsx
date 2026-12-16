import type { Metadata } from "next";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { StartModal } from "@/components/site/StartModal";
import { Verifier } from "@/components/site/Verifier";
import { siteSources } from "@/lib/sources";

export const metadata: Metadata = { title: "Check an evidence pack", description: "Check that an Aabo evidence pack and its original files have not been changed. Runs in your browser." };

export default function VerifyPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <StartModal />
      <main className="mx-auto max-w-[820px] px-4 py-14 sm:px-6 sm:py-20">
        <div className="t-eyebrow">For regulators, lawyers and anyone sent a pack</div>
        <h1 className="t-display mt-3 text-fg">Check an evidence <span className="accent-word">pack.</span></h1>
        <p className="t-body-lg mt-3 max-w-2xl text-fg-2">Every Aabo evidence pack carries a fingerprint of the original screenshots and chat export. Drop the PDF and the originals here to see whether anything was changed after the pack was made.</p>
        <div className="mt-10"><Verifier /></div>
      </main>
      <SiteFooter sources={siteSources()} />
    </div>
  );
}
