import mongoose, { Schema, Document } from "mongoose";

/**
 * Jedno miejsce firmy = jeden kod dostępu (kolekcja `companyseats`).
 * Kod w bazie: `codeHash` (HMAC-SHA256, do wyszukiwania) i `codeEnc` (AES-256-GCM, żeby panel firmy i PDF mogły go pokazać).
 * Pracownik zajmuje miejsce kodem, ustawia 4-cyfrowy PIN (bcrypt) i dostaje konto bez e-maila (User.companyId).
 * Zwolnienie miejsca przez admina: osoba trafia do `history`, miejsce wraca z nowym kodem.
 */
export interface SeatHistoryEntry {
    userId: string;
    firstName: string;
    lastName: string;
    claimedAt?: Date;
    releasedAt: Date;
}

export interface CompanySeatDoc extends Document {
    companyId: string;
    codeHash: string;
    codeEnc: string;
    codeCreatedAt: Date;
    // zajęte miejsce
    userId?: string;
    firstName?: string;
    lastName?: string;
    claimedAt?: Date;
    pinHash?: string;
    failedAttempts: number;
    lockedUntil?: Date;
    lastLoginAt?: Date;
    history: SeatHistoryEntry[];
    createdAt: Date;
    updatedAt: Date;
}

const HistorySchema = new Schema<SeatHistoryEntry>(
    {
        userId: { type: String, required: true },
        firstName: { type: String, default: "" },
        lastName: { type: String, default: "" },
        claimedAt: { type: Date },
        releasedAt: { type: Date, required: true },
    },
    { _id: false }
);

const CompanySeatSchema = new Schema<CompanySeatDoc>(
    {
        companyId: { type: String, required: true, index: true },
        codeHash: { type: String, required: true, unique: true },
        codeEnc: { type: String, required: true },
        codeCreatedAt: { type: Date, required: true },
        userId: { type: String, index: true },
        firstName: { type: String, trim: true, maxlength: 50 },
        lastName: { type: String, trim: true, maxlength: 50 },
        claimedAt: { type: Date },
        pinHash: { type: String, select: false },
        failedAttempts: { type: Number, default: 0 },
        lockedUntil: { type: Date },
        lastLoginAt: { type: Date },
        history: { type: [HistorySchema], default: [] },
    },
    { timestamps: true }
);

export default mongoose.model<CompanySeatDoc>("CompanySeat", CompanySeatSchema);
