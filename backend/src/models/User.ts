import mongoose, { Schema, Document } from "mongoose";
import bcrypt from "bcryptjs";

export interface PurchasedCourse {
    courseId: string;
    purchaseDate: Date;
    expiresAt: Date;
    status: "active" | "expired";
    orderNumber: string;
}

export interface UserDoc extends Document {
    name: string;          // pełne imię i nazwisko (firstName + lastName)
    firstName?: string;
    lastName?: string;
    email: string;
    password: string;
    isAdmin: boolean;
    phone?: string;
    address?: string;
    city?: string;
    postalCode?: string;
    language?: "de" | "en" | "uk" | "pl"; // język strony przy rejestracji/zakupie: język maili do konta
    purchasedCourses: PurchasedCourse[];
    // Reset hasła: w bazie tylko hash SHA-256 tokenu, nigdy sam token
    passwordResetTokenHash?: string;
    passwordResetExpires?: Date;
    // Firmenzugang: konto pracownika z kodu (bez prawdziwego e-maila, adres techniczny w domenie .invalid)
    companyId?: string;
    companySeatId?: string;
    createdAt: Date;
    comparePassword(candidatePassword: string): Promise<boolean>;
}

const PurchasedCourseSchema = new Schema<PurchasedCourse>({
    courseId: { type: String, required: true },
    purchaseDate: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    status: { type: String, enum: ["active", "expired"], default: "active" },
    orderNumber: { type: String, required: true },
});

const UserSchema = new Schema<UserDoc>(
    {
        name: { type: String, required: true },
        firstName: { type: String, trim: true },
        lastName: { type: String, trim: true },
        email: { type: String, required: true, unique: true, trim: true, lowercase: true },
        password: { type: String, required: true },
        isAdmin: { type: Boolean, default: false },
        phone: String,
        address: String,
        city: String,
        postalCode: String,
        language: { type: String, enum: ["de", "en", "uk", "pl"] },
        purchasedCourses: [PurchasedCourseSchema],
        passwordResetTokenHash: { type: String, index: true, select: false },
        passwordResetExpires: { type: Date, select: false },
        companyId: { type: String, index: true, sparse: true },
        companySeatId: { type: String },
    },
    { timestamps: true }
);

// Hash password before saving
UserSchema.pre("save", async function (next) {
    if (!this.isModified("password")) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// Compare password method
UserSchema.methods.comparePassword = async function (
    candidatePassword: string
): Promise<boolean> {
    return bcrypt.compare(candidatePassword, this.password);
};

export default mongoose.model<UserDoc>("User", UserSchema);