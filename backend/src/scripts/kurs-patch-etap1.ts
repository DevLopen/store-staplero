/**
 * Łatka treści kursu na SZKIC (draft) kursu LearningCourse, etapy poprawy kursu (7.12.2026).
 *
 *   npx ts-node --transpile-only src/scripts/kurs-patch-etap1.ts [plik.json …]          podgląd (dry-run), nic nie zapisuje
 *   npx ts-node --transpile-only src/scripts/kurs-patch-etap1.ts [plik.json …] --apply  zapis do szkicu
 *
 * Pliki łatki jako argumenty, w kolejności wprowadzania (domyślnie src/scripts/content/patch-etap1.json), np.
 *   … kurs-patch-etap1.ts src/scripts/content/patch-etap1.json src/scripts/content/patch-etap2.json
 * Opcje: --slug <kurs> (domyślnie z pliku), --uri <mongodb://…> (domyślnie MONGO_URI z backend/.env),
 *        --report <plik.json> (raport w JSON).
 *
 * Kilka plików: ten sam krok i pole w dwóch etapach jest dozwolone tylko jako ciąg (późniejszy etap ma „vorher”
 * równe „neu” wcześniejszego). Inaczej to konflikt między etapami: późniejsze pole jest pomijane i raportowane.
 * Pole z samym `de` (np. źródło, `meta`) zmienia tylko tekst niemiecki, inne języki węzła zostają.
 *
 * Zasady:
 * - Zmienia tylko pola wskazane w pliku i tylko wtedy, gdy obecny tekst DE w szkicu jest taki sam jak „vorher”
 *   (porównanie po ujednoliceniu spacji). Inaczej pole jest pomijane i wypisane w raporcie jako różnica.
 * - Pole, którego wcześniej nie było (vorher = null), jest dopisywane tylko, gdy w szkicu dalej go nie ma.
 * - Pole, które ma już nowy tekst we wszystkich językach z pliku, jest pomijane („schon drin”), więc skrypt można puścić drugi raz.
 *   Pola etapu interpunkcji, w których DE się nie zmienia (vorher = neu.de), poprawiają tylko inne języki.
 * - Przy kartach z obrazem ustawia `data.visual`, gdy go nie ma (inny obraz = różnica, bez zmiany).
 * - NIGDY nie publikuje: `published` zostaje bez zmian. Kursanci zobaczą zmiany dopiero po „Veröffentlichen” w panelu.
 * - Zapis jak autosave panelu: warunek na `revision` (równoległa edycja w panelu = przerwanie), revision + 1, draftChangedAt.
 */
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import LearningCourse, { CourseContent, LANGS, LText } from "../models/LearningCourse";
import { validateContent } from "../utils/learningContent";

type Felder = Record<string, { vorher: string | null; neu: LText }>;
interface Karte { lesson: string; karte?: number; type: string; typ?: string; prioritaet?: number; felder: Felder; visual?: { typ: string } }
export interface Patch { kurs: string; etappe?: string; karten: Record<string, Karte> }

export type Stand = "geaendert" | "neu" | "schon" | "abweichung" | "fehlt" | "konflikt";
export interface Zeile { etappe?: string; step: string; lesson: string; feld: string; stand: Stand; ist?: string | null; vorher?: string | null; neu?: string; hinweis?: string }

const norm = (s: unknown) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : null);
const isObj = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v);
const key = (p: string) => (/^\d+$/.test(p) ? Number(p) : p);

/** Węzeł pod ścieżką „points.1.v” albo undefined. */
function get(root: any, pfad: string): any {
    let o = root;
    for (const p of pfad.split(".")) { if (o == null) return undefined; o = o[key(p)]; }
    return o;
}
/** Ustawia węzeł. Brakujący element tablicy wolno dopisać tylko na jej końcu (np. nowy punkt). */
function set(root: any, pfad: string, wert: unknown): string | null {
    const czesci = pfad.split(".");
    let o = root;
    for (let i = 0; i < czesci.length - 1; i++) {
        const k = key(czesci[i]);
        if (o[k] == null) {
            if (Array.isArray(o) && k !== o.length) return `Lücke in ${czesci.slice(0, i + 1).join(".")}`;
            o[k] = typeof key(czesci[i + 1]) === "number" ? [] : {};
        }
        o = o[k];
    }
    const last = key(czesci[czesci.length - 1]);
    if (Array.isArray(o) && typeof last === "number" && last > o.length) return `Lücke in ${pfad}`;
    o[last] = wert;
    return null;
}

/** Łatka na kopii szkicu. Zwraca nowy szkic i raport; wejście zostaje bez zmian. */
export function patchDraft(draft: CourseContent, patch: Patch): { draft: CourseContent; zeilen: Zeile[]; geaendert: number } {
    const d: CourseContent = JSON.parse(JSON.stringify(draft));
    const steps = new Map<string, { lesson: string; step: any }>();
    for (const ch of d.chapters) for (const l of ch.lessons) for (const s of l.steps) steps.set(s.id, { lesson: l.id, step: s });
    const zeilen: Zeile[] = [];
    let geaendert = 0;
    for (const [sid, k] of Object.entries(patch.karten)) {
        const hit = steps.get(sid);
        if (!hit) { zeilen.push({ step: sid, lesson: k.lesson, feld: "*", stand: "fehlt", hinweis: "Schritt nicht im Entwurf" }); continue; }
        if (hit.step.type !== k.type) { zeilen.push({ step: sid, lesson: hit.lesson, feld: "*", stand: "abweichung", hinweis: `Typ ${hit.step.type} statt ${k.type}` }); continue; }
        const hinweis = hit.lesson !== k.lesson ? `Schritt liegt in ${hit.lesson}, erwartet ${k.lesson}` : undefined;
        const data = hit.step.data ?? (hit.step.data = {});
        for (const [feld, f] of Object.entries(k.felder)) {
            const node = get(data, feld);
            const ist = isObj(node) ? norm(node.de) : node == null ? null : norm(String(node));
            const z: Zeile = { step: sid, lesson: hit.lesson, feld, stand: "abweichung", ist, vorher: f.vorher, neu: f.neu.de, hinweis };
            const neu: LText = {};
            for (const l of LANGS) if (typeof f.neu[l] === "string") neu[l] = f.neu[l];
            const alleGleich = isObj(node) && Object.entries(neu).every(([l, v]) => norm(node[l]) === norm(v));
            if (alleGleich) z.stand = "schon";
            else if (ist !== null && ist === norm(f.neu.de) && ist !== norm(f.vorher)) z.hinweis = [hinweis, "DE schon neu, andere Sprachen weichen ab"].filter(Boolean).join("; ");
            else if (f.vorher === null ? (node == null || ist === "") : (isObj(node) && ist === norm(f.vorher))) {
                // nur bekannte Sprachen ersetzen, andere Schlüssel des Knotens bleiben
                const err = set(data, feld, isObj(node) ? { ...node, ...neu } : neu);
                if (err) { z.stand = "fehlt"; z.hinweis = err; }
                else {
                    z.stand = f.vorher === null ? "neu" : "geaendert"; geaendert++;
                    const alt = isObj(node) ? LANGS.filter(l => l !== "de" && !(l in neu) && typeof node[l] === "string" && node[l].trim()) : [];
                    if (alt.length) z.hinweis = [hinweis, `nur DE geändert, ${alt.join("/").toUpperCase()} unverändert`].filter(Boolean).join("; ");
                }
            }
            zeilen.push(z);
        }
        if (k.visual) {
            const v = data.visual;
            const z: Zeile = { step: sid, lesson: hit.lesson, feld: "visual", stand: "abweichung", ist: v?.typ ?? null, vorher: null, neu: k.visual.typ };
            if (v?.typ === k.visual.typ) z.stand = "schon";
            else if (v == null) { data.visual = { ...k.visual }; z.stand = "neu"; geaendert++; }
            zeilen.push(z);
        }
    }
    return { draft: d, zeilen, geaendert };
}

/**
 * Konflikty między etapami: ten sam krok i pole w kilku plikach. Dozwolony jest tylko ciąg (późniejsze „vorher” = wcześniejsze „neu”,
 * albo ten sam nowy tekst). Konfliktowe pola są usuwane z późniejszego etapu i trafiają do raportu.
 */
export function konflikte(patches: Patch[]): { patches: Patch[]; zeilen: Zeile[] } {
    const erst = new Map<string, { etappe: string; neu: string | null }>();
    const zeilen: Zeile[] = [];
    const out = patches.map((p, i) => {
        const etappe = p.etappe ?? `Datei ${i + 1}`;
        const karten: Record<string, Karte> = {};
        for (const [sid, k] of Object.entries(p.karten)) {
            const felder: Felder = {};
            for (const [feld, f] of Object.entries(k.felder)) {
                const id = `${sid}|${feld}`, vor = erst.get(id);
                if (vor && norm(f.neu.de) !== vor.neu && norm(f.vorher) !== vor.neu) {
                    zeilen.push({ etappe, step: sid, lesson: k.lesson, feld, stand: "konflikt", ist: vor.neu, vorher: f.vorher, neu: f.neu.de, hinweis: `auch in ${vor.etappe}, „vorher“ passt nicht zu dessen neuem Text` });
                    continue;
                }
                erst.set(id, { etappe, neu: norm(f.neu.de) });
                felder[feld] = f;
            }
            let visual = k.visual;
            if (visual) {
                const id = `${sid}|visual`, vor = erst.get(id);
                if (vor && vor.neu !== visual.typ) { zeilen.push({ etappe, step: sid, lesson: k.lesson, feld: "visual", stand: "konflikt", ist: vor.neu, neu: visual.typ, hinweis: `anderes Bild in ${vor.etappe}` }); visual = undefined; }
                else erst.set(id, { etappe, neu: visual.typ });
            }
            karten[sid] = { ...k, felder, visual };
        }
        return { ...p, etappe, karten };
    });
    return { patches: out, zeilen };
}

const ZNAK: Record<Stand, string> = { geaendert: "~", neu: "+", schon: "=", abweichung: "!", fehlt: "?", konflikt: "x" };
const kurz = (s: string | null | undefined, n = 160) => (s == null ? "(leer)" : s.length > n ? `${s.slice(0, n)} …` : s);

export function bericht(zeilen: Zeile[]): string {
    const out: string[] = [];
    let step = "", etappe: string | undefined;
    for (const z of zeilen) {
        if (z.etappe !== etappe) { etappe = z.etappe; step = ""; if (etappe) out.push(`\n══ ${etappe} ══`); }
        if (z.step !== step) { step = z.step; out.push(`\n${z.step} (${z.lesson})`); }
        out.push(`  ${ZNAK[z.stand]} ${z.feld}${z.hinweis ? `  [${z.hinweis}]` : ""}`);
        if (z.stand === "geaendert") { out.push(`      - ${kurz(z.ist)}`); out.push(`      + ${kurz(z.neu)}`); }
        if (z.stand === "neu") out.push(`      + ${kurz(z.neu)}`);
        if (z.stand === "konflikt") { out.push(`      früherer Etappe: ${kurz(z.ist)}`); out.push(`      dieser vorher:   ${kurz(z.vorher)}`); }
        if (z.stand === "abweichung" && z.feld !== "*") { out.push(`      im Entwurf: ${kurz(z.ist)}`); out.push(`      erwartet:   ${kurz(z.vorher)}`); }
    }
    const n = (s: Stand) => zeilen.filter(z => z.stand === s).length;
    out.push(`\nSumme: ${n("geaendert")} geändert, ${n("neu")} neu, ${n("schon")} schon drin, ${n("abweichung")} Abweichungen (nicht angefasst), ${n("fehlt")} fehlt, ${n("konflikt")} Konflikte zwischen Etappen`);
    out.push("Legende: ~ geändert, + neu, = schon drin, ! Abweichung (übersprungen), ? nicht gefunden, x Konflikt zwischen Etappen (übersprungen)");
    return out.join("\n");
}

const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };

async function main() {
    const apply = process.argv.includes("--apply");
    const mitWert = new Set(["--slug", "--uri", "--report", "--file"]);
    const files = process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && !mitWert.has(all[i - 1]));
    if (arg("--file")) files.push(arg("--file")!);
    if (!files.length) files.push(path.join(__dirname, "content", "patch-etap1.json"));
    const roh: Patch[] = files.map(f => JSON.parse(fs.readFileSync(path.resolve(f), "utf8")));
    const slug = arg("--slug") ?? roh[0].kurs;
    if (roh.some(p => p.kurs !== slug)) throw new Error("Dateien gehören zu verschiedenen Kursen");
    const { patches, zeilen: konfl } = konflikte(roh);
    let uri = arg("--uri");
    if (!uri) { (await import("dotenv")).config({ path: path.join(__dirname, "../../.env") }); uri = process.env.MONGO_URI; }
    if (!uri) throw new Error("MONGO_URI fehlt (backend/.env oder --uri)");
    await mongoose.connect(uri);
    try {
        const c = await LearningCourse.findOne({ slug }).lean();
        if (!c) throw new Error(`Kurs ${slug} nicht gefunden`);
        let draft = c.draft as CourseContent, geaendert = 0;
        const zeilen: Zeile[] = [];
        for (const p of patches) {
            const r = patchDraft(draft, p);
            draft = r.draft; geaendert += r.geaendert;
            zeilen.push(...r.zeilen.map(z => ({ ...z, etappe: p.etappe })), ...konfl.filter(z => z.etappe === p.etappe));
        }
        console.log(`Dateien: ${files.map(f => path.basename(f)).join(", ")}`);
        console.log(`Kurs ${slug}, Entwurf Revision ${c.revision}, veröffentlicht Version ${c.published?.version ?? "keine"}`);
        console.log(`Modus: ${apply ? "SCHREIBEN in den Entwurf (--apply)" : "Vorschau (dry-run), nichts wird gespeichert"}`);
        console.log(bericht(zeilen));
        const rep = arg("--report");
        if (rep) fs.writeFileSync(rep, JSON.stringify({ slug, apply, revision: c.revision, zeilen }, null, 1));
        if (!apply) { console.log("\nZum Schreiben: --apply. Veröffentlichen danach nur im Panel (Kurse › Veröffentlichen)."); return; }
        if (!geaendert) { console.log("\nNichts zu schreiben."); return; }
        const errs = validateContent(draft);
        if (errs.length) throw new Error(`Entwurf ungültig, nichts gespeichert: ${errs.slice(0, 5).join("; ")}`);
        const res = await LearningCourse.updateOne(
            { _id: c._id, revision: c.revision },
            { $set: { draft, draftChangedAt: new Date() }, $inc: { revision: 1 } },
        );
        if (res.modifiedCount !== 1) throw new Error("Entwurf wurde inzwischen im Panel geändert (Revision). Nichts gespeichert, bitte erneut starten.");
        console.log(`\nGespeichert: ${geaendert} Änderungen im Entwurf, Revision ${c.revision} → ${c.revision + 1}. Nicht veröffentlicht.`);
    } finally {
        await mongoose.disconnect();
    }
}

if (require.main === module) main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
