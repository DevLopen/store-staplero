import mongoose, { Schema, Document } from "mongoose";

/**
 * Firmenzugang (2026-12-03): firma, z którą właściciel umówił się poza stroną. Admin zakłada ją w panelu,
 * system tworzy po jednym kodzie na miejsce (CompanySeat). Osoba kontaktowa wchodzi do panelu firmy linkiem z maila.
 * Nowa kolekcja `companies`, bez zmian w istniejących danych.
 */
export type CompanyLang = "de" | "en" | "pl" | "uk";

/**
 * Konto osoby kontaktowej połączone z firmą (7.12.2026): panel firmy widoczny w koncie (/dashboard).
 * Połączenie powstaje tylko z ważnym linkiem z maila (dowód skrzynki) i zalogowaną sesją albo hasłem konta
 * z tym samym adresem co contact.email; sama zgodność adresu nie wystarcza (rejestracja nie weryfikuje e-maila).
 * via: link = zalogowany otworzył link, login = zalogował się z panelu, register = założył konto z panelu.
 */
export interface CompanyLinkedUser {
    userId: string;
    linkedAt: Date;
    via: "link" | "login" | "register";
}

export interface CompanyDoc extends Document {
    name: string;
    contact: { firstName: string; lastName: string; email: string; phone?: string };
    courseId: string;            // LearningCourse (Online-Kurs)
    seats: number;               // liczba miejsc = liczba kodów
    validFrom: Date;             // od tego dnia kod można wpisać
    validTo: Date;               // do końca tego dnia działają kody, panel firmy i dostęp do kursu
    language: CompanyLang;       // mail, panel firmy, karty z kodami
    active: boolean;             // wyłączona = kody, panel i kurs nie działają
    invoiceNumber?: string;
    note?: string;
    // Panel firmy: w bazie tylko hash tokenu z linku (SHA-256), nigdy sam token
    panelTokenHash?: string;
    panelLinkSentAt?: Date;
    panelLinkRevokedAt?: Date;
    linkedUsers?: CompanyLinkedUser[]; // opcjonalne: stare dokumenty bez pola działają jak dotąd
    createdBy?: string;
    createdAt: Date;
    updatedAt: Date;
}

const CompanySchema = new Schema<CompanyDoc>(
    {
        name: { type: String, required: true, trim: true, maxlength: 120 },
        contact: {
            firstName: { type: String, required: true, trim: true, maxlength: 50 },
            lastName: { type: String, required: true, trim: true, maxlength: 50 },
            email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
            phone: { type: String, trim: true, maxlength: 40 },
        },
        courseId: { type: String, required: true },
        seats: { type: Number, required: true, min: 1, max: 500 },
        validFrom: { type: Date, required: true },
        validTo: { type: Date, required: true },
        language: { type: String, enum: ["de", "en", "pl", "uk"], default: "de" },
        active: { type: Boolean, default: true },
        invoiceNumber: { type: String, trim: true, maxlength: 60 },
        note: { type: String, trim: true, maxlength: 2000 },
        panelTokenHash: { type: String, index: true, select: false },
        panelLinkSentAt: { type: Date },
        panelLinkRevokedAt: { type: Date },
        linkedUsers: {
            type: [new Schema<CompanyLinkedUser>({
                userId: { type: String, required: true },
                linkedAt: { type: Date, required: true },
                via: { type: String, enum: ["link", "login", "register"], required: true },
            }, { _id: false })],
            default: undefined, // bez pustej tablicy w starych i nowych dokumentach, dopóki nikt się nie połączy
        },
        createdBy: { type: String },
    },
    { timestamps: true }
);

// Kafelek w koncie: firmy połączone z użytkownikiem (indeks wielokluczowy, rzadki: tylko dokumenty z polem)
CompanySchema.index({ "linkedUsers.userId": 1 }, { sparse: true });

export default mongoose.model<CompanyDoc>("Company", CompanySchema);
