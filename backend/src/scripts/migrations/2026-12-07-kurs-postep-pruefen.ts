/**
 * Kontrola 2026-12-07: postęp kursów online v2 (LessonProgress) zapisany przez stary front przed wdrożeniem nowego.
 *
 * Tylko odczyt. Skrypt niczego nie zapisuje i nie ma trybu --apply. Nie wypisuje danych osób (tylko liczby i id tematów).
 *
 * Tło: w starym froncie (produkcja do 12.2026) „Weiter zum nächsten Thema” zapisywało ukończenie tematu przy NASTĘPNYM
 * temacie (useMutation dostawał już nowy lessonId, zanim zapytanie wyszło; poprawione w 2a62e7d, sprawdzone 7.12.2026 na
 * starym froncie z atrapą API). Skutki w danych:
 *   A  temat zwykły z krokiem = ostatni krok i completed: false   ukończony, tylko bez flagi. Nowy front liczy go jako ukończony
 *                                                               (src/learning/api.ts withReachedEnd), dane zostają bez zmian.
 *   B  temat zwykły z completed: true i krokiem < ostatni         zwykle temat, w którym kursant właśnie jest (flaga z poprzedniego
 *                                                               tematu). Nowy front otwiera go na zapisanym kroku i pokazuje jako bieżący.
 *   C  egzamin końcowy z completed: true zapisanym w ciągu 10 min  możliwe fałszywe „Abschlussprüfung abgeschlossen”: ukończenie
 *      po zdanym teście modułu tuż przed nim                       z przejścia dalej po teście modułu. Nowy front tego nie rozpozna;
 *                                                               decyzja właściciela, czy sprawdzić te osoby ręcznie.
 *
 *   npx ts-node --transpile-only src/scripts/migrations/2026-12-07-kurs-postep-pruefen.ts
 */
import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import LearningCourse from "../../models/LearningCourse";
import LessonProgress from "../../models/LessonProgress";

const MIN = 60_000;

(async () => {
    await mongoose.connect(process.env.MONGO_URI as string);
    console.log(`Kontrola postępu kursów v2 (tylko odczyt) na bazie ${mongoose.connection.name}`);
    const courses = await LearningCourse.find({ published: { $exists: true } }).lean();
    for (const c of courses) {
        const courseId = String(c._id);
        const lessons = c.published!.chapters.flatMap(ch => ch.lessons);
        const order = lessons.map(l => l.id);
        const len = new Map(lessons.map(l => [l.id, l.steps.length]));
        const isGate = (id: string) => !!lessons.find(l => l.id === id)?.steps.some(s => s.type === "choice" && (s.data as { gate?: boolean })?.gate);
        const isExam = (id: string) => !!lessons.find(l => l.id === id)?.steps.some(s => s.type === "sim" && (s.data as { sim?: string })?.sim === "final");
        const rows = await LessonProgress.find({ courseId }).lean();
        const users = new Set(rows.map(r => r.userId));
        const byUser = new Map<string, Map<string, (typeof rows)[number]>>();
        for (const r of rows) { if (!byUser.has(r.userId)) byUser.set(r.userId, new Map()); byUser.get(r.userId)!.set(r.lessonId, r); }
        let a = 0, b = 0, cnt = 0, unknown = 0;
        const aUsers = new Set<string>(), bUsers = new Set<string>(), cUsers = new Set<string>();
        for (const r of rows) {
            const n = len.get(r.lessonId);
            if (n === undefined) { unknown++; continue; }
            if (isGate(r.lessonId) || isExam(r.lessonId)) continue;
            if (!r.completed && n > 1 && r.step >= n - 1) { a++; aUsers.add(r.userId); }
            if (r.completed && r.step < n - 1) { b++; bUsers.add(r.userId); }
        }
        for (const [userId, mine] of byUser) {
            for (const [lessonId, r] of mine) {
                if (!isExam(lessonId) || !r.completed || !r.completedAt) continue;
                const prev = order[order.indexOf(lessonId) - 1];
                const g = prev ? mine.get(prev) : undefined;
                const gAt = g?.completedAt ?? g?.updatedAt;
                if (g && isGate(prev) && gAt && +new Date(r.completedAt) - +new Date(gAt) < 10 * MIN) { cnt++; cUsers.add(userId); }
            }
        }
        console.log(`\nKurs ${c.slug}: ${rows.length} Einträge, ${users.size} Teilnehmer, Themen ${order.length}`);
        console.log(`  A ukończone bez flagi (nowy front liczy jako ukończone): ${a} tematów u ${aUsers.size} osób`);
        console.log(`  B oznaczone jako ukończone bez ostatniego kroku (nowy front: bieżący temat): ${b} tematów u ${bUsers.size} osób`);
        console.log(`  C egzamin ukończony < 10 min po teście modułu (do sprawdzenia ręcznie): ${cnt} u ${cUsers.size} osób`);
        if (unknown) console.log(`  Postęp przy tematach, których nie ma w opublikowanej wersji: ${unknown} (bez zmian, nie liczy się)`);
    }
    await mongoose.disconnect();
})().catch(e => { console.error(e); process.exit(1); });
