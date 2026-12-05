import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { KasseSeite } from "@/components/staplero/Kasse";
import { KASSE, tx } from "@/i18n/kasse.i18n";
import { useLanguage } from "@/contexts/LanguageContext";
import { fill, fmtDate, fmtMoney } from "@/components/dashboard/panelUtils";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

type SeatsSummary = { total: number; open: number; withEmail: number; buyerParticipates: boolean };

// Strona po płatności: w 4 językach (język strony), z informacją o wolnych miejscach.
// Nowy wygląd (makieta, runda 20); weryfikacja sesji, dane zamówienia i warunki bez zmian.
const CheckoutSuccess = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { t, language } = useLanguage();
    const sessionId = searchParams.get("session_id");

    const [order, setOrder] = useState<any>(null);
    const [seats, setSeats] = useState<SeatsSummary | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (!sessionId) {
            navigate("/");
            return;
        }
        const verifySession = async () => {
            try {
                const response = await fetch(`${API_URL}/checkout/verify/${encodeURIComponent(sessionId)}`);
                const data = await response.json();
                if (data.success && data.order) {
                    setOrder(data.order);
                    setSeats(data.seats || null);
                }
            } catch (err) {
                console.error(err);
            } finally {
                setIsLoading(false);
            }
        };
        verifySession();
    }, [sessionId, navigate]);

    const L = (o: Parameters<typeof tx>[0]) => tx(o, language);
    const ohneAusruf = (s: string) => s.replace(/\s*!$/, "");
    const shell = (children: React.ReactNode) => (
        <KasseSeite art="konto">
            <main id="inhalt" className="kasse2 konto">{children}</main>
        </KasseSeite>
    );

    if (isLoading) {
        return shell(<p className="ko-laden" role="status">{t("checkoutSuccess.loading")}</p>);
    }

    if (!order) {
        return shell(
            <div className="konto-karte blatt">
                <h1>{t("checkoutSuccess.notFound")}</h1>
                <div className="konto-knoepfe">
                    <button className="knopf knopf-signal" type="button" onClick={() => navigate("/")}>{t("checkoutSuccess.backHome")}</button>
                </div>
            </div>
        );
    }

    const d = order.practicalCourseDetails;
    const hasOnline = (order.items || []).some((i: any) => i.courseId);
    const buyerIn = seats ? seats.buyerParticipates : true;
    const multi = !!seats && (seats.total > 1 || !seats.buyerParticipates);
    const courseDate = d?.startDate
        ? d.endDate && d.endDate !== d.startDate
            ? `${fmtDate(d.startDate, language, { weekday: "short", day: "numeric", month: "long" })} - ${fmtDate(d.endDate, language, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}`
            : fmtDate(d.startDate, language, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
        : "";
    const einladungen = seats && seats.withEmail > 0
        ? (seats.withEmail === 1 ? t("checkoutSuccess.invitesSentOne") : fill(t("checkoutSuccess.invitesSent"), { n: seats.withEmail }))
        : "";
    const ohneDoppelpunkt = (s: string) => s.replace(/:\s*$/, "");

    return shell(
        <>
            <div className="erfolg-kopf">
                <span className="haken-gross" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
                <div>
                    <h1>{ohneAusruf(t("checkoutSuccess.successTitle"))}</h1>
                    <p className="konto-lead">{t("checkoutSuccess.successDesc")}</p>
                </div>
            </div>

            <div className="erfolg-raster">
                <div className="erfolg-haupt">
                    {/* Wolne miejsca: najważniejsze zadanie po zakupie dla kilku osób (te same warunki co na produkcji) */}
                    {multi && seats && seats.open > 0 && (
                        <section className="blatt plaetze" aria-labelledby="plaetze-titel">
                            <h2 id="plaetze-titel">{fill(t("checkoutSuccess.seatsOpenTitle"), { x: seats.open, y: seats.total })}</h2>
                            <p>{t(hasOnline ? "checkoutSuccess.seatsOpenText" : "checkoutSuccess.seatsOpenTextPractical")}</p>
                            {einladungen && <p className="plaetze-mail">{einladungen}</p>}
                            <button className="knopf knopf-dunkel" type="button" onClick={() => navigate("/dashboard#bestellungen")}>
                                {t("checkoutSuccess.seatsButton")}
                            </button>
                        </section>
                    )}
                    {multi && seats && seats.open === 0 && einladungen && (
                        <p className="blatt plaetze-mail">{einladungen}</p>
                    )}

                    {order.type === "online" && buyerIn && (
                        <section className="blatt" aria-labelledby="online-titel">
                            <h2 id="online-titel">{ohneAusruf(t("checkoutSuccess.courseUnlocked"))}</h2>
                            <p>
                                {order.expiresAt
                                    ? fill(t("checkoutSuccess.courseAccessUntil"), { date: fmtDate(order.expiresAt, language) })
                                    : t("checkoutSuccess.step2OnlineDesc")}
                            </p>
                            <button className="knopf knopf-dunkel ko-start" type="button" onClick={() => navigate("/dashboard#kurse")}>
                                {t("checkoutSuccess.goToCourse")}
                            </button>
                        </section>
                    )}

                    {order.type === "practical" && d && (
                        <section className="blatt" aria-labelledby="termin-titel">
                            <h2 id="termin-titel">{t("checkoutSuccess.yourAppointment")}</h2>
                            <dl className="ku-daten erfolg-daten">
                                {d.locationName && <div><dt>{ohneDoppelpunkt(t("checkoutSuccess.location"))}</dt><dd>{d.locationName}</dd></div>}
                                {d.locationAddress && <div><dt>{ohneDoppelpunkt(t("checkoutSuccess.addressLabel"))}</dt><dd>{d.locationAddress}</dd></div>}
                                {courseDate && <div><dt>{ohneDoppelpunkt(t("checkoutSuccess.date"))}</dt><dd>{courseDate}</dd></div>}
                                {d.time && <div><dt>{ohneDoppelpunkt(t("checkoutSuccess.time"))}</dt><dd>{d.time}</dd></div>}
                                {seats && seats.total > 0 && <div><dt>{L(KASSE.teilnehmer)}</dt><dd>{seats.total}</dd></div>}
                            </dl>
                            <p className="k-hilfe">{t("checkoutSuccess.confirmEmail")}</p>
                        </section>
                    )}

                    <section className="blatt" aria-labelledby="weiter-titel">
                        <h2 id="weiter-titel">{t("checkoutSuccess.nextSteps")}</h2>
                        <ul className="schritte-liste">
                            <li><strong>{t("checkoutSuccess.step1Title")}</strong>{t("checkoutSuccess.step1Desc")}</li>
                            {order.type === "online"
                                ? <li><strong>{t("checkoutSuccess.step2OnlineTitle")}</strong>{t("checkoutSuccess.step2OnlineDesc")}</li>
                                : <li><strong>{t("checkoutSuccess.step2PractTitle")}</strong>{t("checkoutSuccess.step2PractDesc")}</li>}
                            <li><strong>{t("checkoutSuccess.step3Title")}</strong>{t("checkoutSuccess.step3Desc")}</li>
                        </ul>
                    </section>
                </div>

                <aside className="blatt erfolg-seite" aria-labelledby="best-titel">
                    <h2 id="best-titel">{t("checkoutSuccess.orderDetails")}</h2>
                    <dl className="ku-daten">
                        <div><dt>{t("checkoutSuccess.orderNumber")}</dt><dd>{order.orderNumber}</dd></div>
                        <div><dt>{t("checkoutSuccess.status")}</dt><dd className="bezahlt">{t("checkoutSuccess.paid")}</dd></div>
                    </dl>
                    <dl className="ku-summe">
                        {(order.items || []).map((item: any, index: number) => (
                            <div key={index}>
                                <dt>{(item.quantity || 1) > 1 ? `${item.quantity} × ` : ""}{item.courseName}</dt>
                                <dd>{fmtMoney(item.price * (item.quantity || 1), language)}</dd>
                            </div>
                        ))}
                        <div className="ku-gesamt"><dt>{t("checkoutSuccess.totalAmount")}</dt><dd>{fmtMoney(order.totalAmount, language)}</dd></div>
                    </dl>
                    <button className="knopf knopf-signal" type="button" onClick={() => navigate("/dashboard")}>{L(KASSE.zumKonto)}</button>
                    <button className="knopf knopf-rand" type="button" onClick={() => navigate("/")}>{t("checkoutSuccess.backToHome")}</button>
                </aside>
            </div>
        </>
    );
};

export default CheckoutSuccess;
