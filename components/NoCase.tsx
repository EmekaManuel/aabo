import { ButtonLink, LogoMark, Eyebrow } from "./ds/primitives";
export function NoCase() {
  return (
    <div className="panel mx-auto mt-6 max-w-lg p-8 text-center">
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface-2 text-fg"><LogoMark size={24} lit={false} /></span>
      <Eyebrow className="mt-5">No case yet</Eyebrow>
      <h1 className="t-title mt-2 text-fg">Nothing to show until you add screenshots</h1>
      <p className="mt-2 text-[14px] text-fg-2">Aabo keeps nothing between visits. Start a case, or try the sample to see how it works.</p>
      <ButtonLink href="/#start" variant="primary" size="lg" className="mt-6" iconRight="arrow-right">Start a case</ButtonLink>
    </div>
  );
}
