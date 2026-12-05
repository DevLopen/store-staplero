import { Fragment, ReactNode } from "react";
import { Link } from "react-router-dom";

/** [tekst](/link) w odpowiedziach FAQ: link wewnętrzny przez router */
export const mitLinks = (s: string): ReactNode =>
  s.split(/(\[[^\]]+\]\(\/[^)\s]*\))/g).map((part, i) => {
    const m = part.match(/^\[([^\]]+)\]\((\/[^)\s]*)\)$/);
    return m ? <Link key={i} to={m[2]}>{m[1]}</Link> : <Fragment key={i}>{part}</Fragment>;
  });
export const ohneLinks = (s: string) => s.replace(/\[([^\]]+)\]\(\/[^)\s]*\)/g, "$1");

