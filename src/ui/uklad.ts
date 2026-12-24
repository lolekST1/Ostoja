/**
 * Ostoja — układ okna: co jest rozwinięte, a co schowane.
 *
 * Mapa zajmuje całe okno, a panele leżą na niej. Kliknięcie w otwartą zakładkę
 * ją zamyka i odsłania mapę, tak samo na dużym ekranie i na telefonie.
 *
 * Nie wie nic o grze. Dostaje gotowe odpowiedzi i ustawia widoczność.
 */

import type { Ikona } from "./ikony.ts";
import { ikona } from "./ikony.ts";

const ZAKLADKI = [
  ["budowa", "Budowa"],
  ["wyprawy", "Wyprawy"],
  ["ulepszenia", "Ulepszenia"],
  ["swieta", "Święta"],
] as const;

export interface Uklad {
  /** Ile pikseli z każdej strony zasłaniają panele. */
  zaslona: () => { lewo: number; prawo: number; gora: number; dol: number };
  /** Na wąskim ekranie chowa panele, bo teraz trzeba wskazać miejsce na mapie. */
  odslonMape: () => void;
  odswiez: (co: { korki: boolean; swieta: boolean; wRece?: string }) => void;
}

export function utworzUklad(naOdlozenie: () => void): Uklad {
  const po = (id: string) => document.querySelector<HTMLElement>(`#${id}`)!;
  const waski = window.matchMedia("(max-width: 860px)");
  const lewy = po("lewy");
  const bok = po("bok");
  const przelacz = po("przelacz-korki");
  const odlozGuzik = po("odloz") as HTMLButtonElement;
  const guziki = new Map<string, HTMLButtonElement>();

  function pokazZakladke(id: string | null): void {
    bok.classList.toggle("zwiniety", id === null);
    for (const [z, guzik] of guziki) {
      guzik.setAttribute("aria-selected", String(z === id));
      po(z).hidden = z !== id;
    }
    if (id && waski.matches) pokazKorki(false);
  }
  function pokazKorki(tak: boolean): void {
    lewy.classList.toggle("zwiniety", !tak);
    przelacz.setAttribute("aria-expanded", String(tak));
    if (tak && waski.matches) pokazZakladke(null);
  }

  for (const [id, nazwa] of ZAKLADKI) {
    const guzik = document.createElement("button");
    guzik.setAttribute("role", "tab");
    guzik.setAttribute("aria-controls", id);
    guzik.innerHTML = `${ikona(id as Ikona)}<span>${nazwa}</span>`;
    guzik.addEventListener("click", () => {
      pokazZakladke(guzik.getAttribute("aria-selected") === "true" ? null : id);
    });
    guziki.set(id, guzik);
    po("zakladki").append(guzik);
  }
  przelacz.innerHTML = `${ikona("korki")}<span>Gdzie się korkuje</span>`;
  przelacz.addEventListener("click", () => pokazKorki(lewy.classList.contains("zwiniety")));
  odlozGuzik.addEventListener("click", naOdlozenie);

  pokazZakladke(waski.matches ? null : "budowa");
  pokazKorki(window.innerWidth >= 1240);

  return {
    zaslona() {
      const gora = po("gora").getBoundingClientRect().bottom;
      if (waski.matches) {
        return { lewo: 0, prawo: 0, gora, dol: window.innerHeight - bok.getBoundingClientRect().top };
      }
      return {
        lewo: lewy.classList.contains("zwiniety") ? 0 : lewy.getBoundingClientRect().right,
        prawo: bok.classList.contains("zwiniety") ? 0 : window.innerWidth - bok.getBoundingClientRect().left,
        gora,
        dol: 0,
      };
    },
    odslonMape() {
      if (!waski.matches) return;
      pokazZakladke(null);
      pokazKorki(false);
    },
    odswiez({ korki, swieta, wRece }) {
      przelacz.classList.toggle("wola", korki);
      guziki.get("swieta")!.classList.toggle("wola", swieta);
      odlozGuzik.hidden = !wRece;
      if (wRece) odlozGuzik.textContent = `Odłóż: ${wRece}`;
    },
  };
}
