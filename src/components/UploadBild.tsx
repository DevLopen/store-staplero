import { useState, type ImgHTMLAttributes } from "react";
import { uploadBild, type BildBreite } from "@/lib/uploadBild";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet"> & {
    /** Adres oryginału z panelu (np. product.thumbnailUrl) */
    url: string;
    /** Szerokości wariantów WebP do srcset (domyślnie wszystkie) */
    breiten?: readonly BildBreite[];
    /** Dla głównego zdjęcia strony: wcześniejsze pobranie */
    priorytet?: boolean;
};

/**
 * Zdjęcie z /uploads w mniejszych wersjach WebP (srcset). Gdy wariant się nie wczyta
 * (np. stary backend bez /api/bild), przełącza się na oryginał, więc zdjęcie zawsze jest widoczne.
 */
const UploadBild = ({ url, breiten, priorytet, onError, ...rest }: Props) => {
    const [zapas, setZapas] = useState(false);
    const q = uploadBild(url, breiten);
    const src = zapas ? q.original : q.src;
    return (
        <img
            {...rest}
            key={src}
            src={src}
            srcSet={zapas ? undefined : q.srcSet}
            {...(priorytet ? { fetchpriority: "high" } : {})}
            onError={(e) => {
                if (!zapas && q.src !== q.original) setZapas(true);
                onError?.(e);
            }}
        />
    );
};

export default UploadBild;
