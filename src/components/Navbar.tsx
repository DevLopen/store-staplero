// Belka strony (nowy wygląd, etap 1). Wszystkie strony importują Navbar, więc dostają nową belkę i menu.
// Implementacja: src/components/staplero/Kopf.tsx.
import Kopf, { type KopfProps } from "@/components/staplero/Kopf";

const Navbar = (props: KopfProps) => <Kopf {...props} />;

export default Navbar;
