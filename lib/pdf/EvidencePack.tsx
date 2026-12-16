import { Document, Page, Text, View, Image, Link, StyleSheet, Font } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { PackData } from "./data";

export function registerFonts(base: string) {
  const f = (w: 400 | 700, ext: boolean) => `${base}/inter-latin${ext ? "-ext" : ""}-${w}-normal.woff`;
  Font.register({ family: "Inter", fonts: [{ src: f(400, false), fontWeight: 400 }, { src: f(700, false), fontWeight: 700 }] });
  Font.register({ family: "InterExt", fonts: [{ src: f(400, true), fontWeight: 400 }, { src: f(700, true), fontWeight: 700 }] });
  Font.registerHyphenationCallback((w) => [w]);
}

const s = StyleSheet.create({
  page: { fontFamily: "Inter", fontSize: 9.5, color: "#000", paddingTop: 44, paddingBottom: 54, paddingHorizontal: 44 },
  footer: { position: "absolute", bottom: 20, left: 44, right: 44, fontSize: 7.5, color: "#333", borderTopWidth: 0.5, borderTopColor: "#000", paddingTop: 5, flexDirection: "row", justifyContent: "space-between" },
  h1: { fontSize: 24, fontWeight: 700, marginBottom: 4, lineHeight: 1.2 }, h2: { fontSize: 14, fontWeight: 700, marginTop: 14, marginBottom: 6, borderBottomWidth: 1, borderBottomColor: "#000", paddingBottom: 2 },
  small: { fontSize: 8, color: "#333" }, bold: { fontWeight: 700 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 8, marginHorizontal: -4 },
  stat: { width: "50%", padding: 4 }, statIn: { borderWidth: 1, borderColor: "#000", padding: 8 }, statV: { fontSize: 22, fontWeight: 700, lineHeight: 1.2 },
  box: { borderWidth: 1, borderColor: "#000", padding: 8, marginTop: 8 },
  inc: { borderTopWidth: 0.5, borderTopColor: "#555", paddingVertical: 6, flexDirection: "row" }, thumb: { width: 62, marginLeft: 8 },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#999", paddingVertical: 3 },
  quote: { borderLeftWidth: 2, borderLeftColor: "#000", paddingLeft: 6, marginVertical: 4 },
});

/** The naira sign is not in Inter's basic Latin file, so it is drawn from the Latin-extended file. */
function T({ children, style }: { children: string; style?: any }) {
  const parts = children.split(/(₦)/);
  return <Text style={style}>{parts.map((p, i) => (p === "₦" ? <Text key={i} style={{ fontFamily: "InterExt" }}>₦</Text> : p))}</Text>;
}
const foot = (d: PackData) => (
  <Text fixed key="foot" style={{ position: "absolute", bottom: 20, left: 44, right: 44, fontSize: 7.5, color: "#333", borderTopWidth: 0.5, borderTopColor: "#000", paddingTop: 5 }}
    render={({ pageNumber, totalPages }) => `${d.disclaimer}   ·   Page ${pageNumber} of ${totalPages}`} />
);
const Sec = ({ children }: { children: ReactNode }) => <Text style={s.h2}>{children}</Text>;

export function EvidencePack({ d }: { d: PackData }) {
  const thumbFor = (n?: number) => (n ? d.shots.find((x) => x.n === n) : undefined);
  return (
    <Document title="Aabo evidence pack" author="Aabo" subject="Evidence pack (general information, not legal advice)" keywords={d.seal?.keywords}>
      <Page size="A4" style={s.page}>
        <Text style={s.small}>AABO · Ààbò · protection</Text>
        <Text style={s.h1}>Evidence pack</Text>
        <T style={s.small}>{`${d.app ? d.app + (d.company ? " · " + d.company : "") + " · " : ""}Generated ${d.generated}`}</T>
        <View style={s.grid}>{d.big.map((b) => (
          <View key={b.label} style={s.stat}><View style={s.statIn}><Text style={s.small}>{b.label.toUpperCase()}</Text><T style={s.statV}>{b.value}</T>{b.sub && <T style={s.small}>{b.sub}</T>}</View></View>
        ))}</View>
        <Sec>Lender register check</Sec>
        <T>{d.register}</T>
        <Sec>Status of the rules (checked on {d.rulesChecked})</Sec>
        {d.statusLines.map((l) => <T key={l} style={{ marginBottom: 3 }}>{`• ${l}`}</T>)}
        <View style={s.box}><T style={s.bold}>{d.oweLine}</T><T style={{ marginTop: 3 }}>{d.disclaimer}</T></View>
        {d.seal && (
          <View style={[s.box, { marginTop: 10 }]} wrap={false}>
            <T style={s.bold}>Pack fingerprint (tamper check)</T>
            <T style={{ fontSize: 7.5, marginTop: 2 }}>{d.seal.fingerprint}</T>
            <T style={[s.small, { marginTop: 3 }]}>{`SHA-256 over the hashes of all ${d.seal.fileCount} original files (listed in the appendix). To check that none was changed, open ${d.seal.verifyUrl} and drop in this PDF with the original files. The check runs in the browser; nothing is uploaded.`}</T>
          </View>
        )}
        <Text style={[s.small, { marginTop: 10 }]}>{d.masked ? "Phone numbers of people in the borrower's contacts are masked in the text of this pack. Original screenshots in the appendix are shown as they were taken." : "This is the full copy: phone numbers of contacts are shown."}</Text>
        {foot(d)}
      </Page>

      <Page size="A4" style={s.page}>
        <Sec>Timeline</Sec>
        <T style={s.small}>Every incident Aabo found, oldest first. "Screenshot" numbers point to the appendix.</T>
        {d.incidents.map((i) => {
          const th = thumbFor(i.shots[0]);
          return (
            <View key={i.n} style={s.inc} wrap={false}>
              <View style={{ flex: 1 }}>
                <T style={s.bold}>{`${i.n}. ${i.when} · ${i.kind}`}</T>
                <T>{i.summary}</T>
                {i.categories.length > 0 && <T style={s.small}>{`Type: ${i.categories.join(", ")}${i.severity ? ` · Severity: ${i.severity}` : ""}`}</T>}
                {(i.from || i.to) && <T style={s.small}>{[i.from && `From: ${i.from}`, i.to && `To: ${i.to}`].filter(Boolean).join("  ·  ")}</T>}
                {i.text && <T style={[s.quote, { fontSize: 8.5 }]}>{i.text.length > 400 ? i.text.slice(0, 400) + "…" : i.text}</T>}
                <T style={s.small}>{`${i.shots.length ? "Screenshot " + i.shots.join(", ") : i.chatLines.length ? "WhatsApp chat, line " + i.chatLines.slice(0, 6).join(", ") : "No screenshot linked"}${i.rules.length ? " · Rules that may apply: " + i.rules.join("; ") : ""}`}</T>
              </View>
              {th && <Image src={th.dataUrl} style={s.thumb} />}
            </View>
          );
        })}
        {foot(d)}
      </Page>

      <Page size="A4" style={s.page}>
        <Sec>Rules that may apply</Sec>
        <T style={s.small}>Aabo cites only rules from its verified library. "May apply" is not a finding: the regulators decide.</T>
        {d.rules.map((r) => (
          <View key={r.id} style={[s.box, { marginTop: 6 }]} wrap={false}>
            <T style={s.bold}>{`${r.title}`}</T>
            <T style={s.small}>{`${r.source}, ${r.section}`}</T>
            <T style={s.quote}>{`"${r.quote}"`}</T>
            {r.reasons.map((x) => <T key={x} style={{ fontSize: 8.5 }}>{`Why it may apply here: ${x}`}</T>)}
            <Link src={r.url} style={{ fontSize: 8, color: "#000" }}>{r.url}</Link>
            <T style={s.small}>{`Quote checked against the official text on ${r.verifiedOn} by ${r.verifiedBy}`}</T>
          </View>
        ))}
        {foot(d)}
      </Page>

      <Page size="A4" style={s.page}>
        <Sec>True cost of the loan</Sec>
        {d.cost ? (
          <View>
            {!d.cost.confirmed && <T style={s.bold}>These loan terms were not confirmed by the borrower.</T>}
            {d.cost.rows.map((r) => (
              <View key={r.label} style={s.row} wrap={false}><T style={{ width: "30%" }}>{r.label}</T><T style={{ width: "45%", fontSize: 8.5 }}>{r.formula}</T><T style={[{ width: "25%", textAlign: "right" }, s.bold]}>{r.value}</T></View>
            ))}
            <T style={{ marginTop: 6 }}>{d.cost.compound}</T>
            {d.cost.note && <T style={s.small}>{d.cost.note}</T>}
            {d.cost.feesShown && <T style={{ marginTop: 6 }}>{`Were the fees shown before borrowing? ${d.cost.feesShown === "yes" ? "Yes, according to the borrower." : "No, according to the borrower."}`}</T>}
          </View>
        ) : <T>The loan terms could not be worked out from the screenshots.</T>}
        {d.deadlines.length > 0 && (<View><Sec>Complaint dates</Sec>{d.deadlines.map((x) => <View key={x.label} style={s.row}><T style={{ width: "75%" }}>{x.label}</T><T style={[{ width: "25%", textAlign: "right" }, s.bold]}>{x.value}</T></View>)}
          <T style={[s.small, { marginTop: 4 }]}>Two documents set two timelines, so both are shown.</T></View>)}
        {foot(d)}
      </Page>

      <Page size="A4" style={s.page}>
        <Sec>Appendix: original files</Sec>
        <T style={s.small}>Each file's SHA-256 hash lets anyone check the file has not been changed since it was read by Aabo.</T>
        {d.chat && (
          <View style={{ marginTop: 10 }} wrap={false}>
            <T style={s.bold}>{`WhatsApp chat export: ${d.chat.name}`}</T>
            <T style={{ fontSize: 7.5, color: "#333" }}>{`SHA-256: ${d.chat.hash}`}</T>
            <T style={s.small}>{`${d.chat.lines} messages and calls from "${d.chat.agent}" were parsed by code (not by a model). Line numbers in the timeline count messages in this export.`}</T>
          </View>
        )}
        {d.shots.map((x) => (
          <View key={x.n} style={{ marginTop: 10 }} wrap={false}>
            <T style={s.bold}>{`Screenshot ${x.n}: ${x.name}`}</T>
            <T style={{ fontSize: 7.5, color: "#333" }}>{`SHA-256: ${x.hash}`}</T>
            <T style={s.small}>{`Read by Aabo: ${x.readAt}`}</T>
            <Image src={x.dataUrl} style={{ width: 230, marginTop: 3, borderWidth: 0.5, borderColor: "#000" }} />
          </View>
        ))}
        {foot(d)}
      </Page>
    </Document>
  );
}
