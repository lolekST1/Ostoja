/**
 * Ostoja: wóz osadników, druga połowa etapu 5 z PLAN.md.
 *
 * Gród wyprawia ludzi przodem do następnego miejsca krainy. Czekają tam z jedną
 * chatą na wóz i ani jednym polanem: kampania przenosi wiedzę i ludzi, nigdy
 * surowce (zasada 9 z PLAN.md).
 *
 * To wybór, nie darmowa premia. Wysłanych ludzi zabraknie tutaj, więc wóz stoi
 * w poprzek zakończenia „osada ludna”.
 */

import type { StanGry } from "./typy.ts";
import type { Dane } from "./budynki.ts";
import { wydajJedzenie, zapasJedzenia } from "./osada.ts";
import { stopienOsady } from "./stopnie.ts";
import { bezczynneRece } from "./wyprawy.ts";

export type BrakDoWozu = "stopien" | "komplet" | "ludnosc" | "rece" | "deski" | "jedzenie";

export interface StanWozu {
  ludzi: number;
  deska: number;
  jedzenie: number;
  wolneRece: number;
  wyslane: number;
  maks: number;
  /** Pierwsza rzecz, która stoi na drodze. null = wóz może ruszać. */
  brak: BrakDoWozu | null;
}

export function stanWozu(stan: StanGry, dane: Dane): StanWozu {
  const w = dane.stale.woz;
  const wolneRece = bezczynneRece(stan).length;
  const wyslane = stan.wyprawieni.length / w.ludzi;

  let brak: BrakDoWozu | null = null;
  if (stopienOsady(stan) !== "grod") brak = "stopien";
  else if (wyslane >= w.maksWozow) brak = "komplet";
  else if (stan.mieszkancy.length - w.ludzi < w.zostajeMin) brak = "ludnosc";
  else if (stan.pula.deska < w.deska) brak = "deski";
  else if (zapasJedzenia(stan) < w.jedzenie) brak = "jedzenie";
  else if (wolneRece < w.ludzi) brak = "rece";

  return {
    ludzi: w.ludzi,
    deska: w.deska,
    jedzenie: w.jedzenie,
    wolneRece,
    wyslane,
    maks: w.maksWozow,
    brak,
  };
}

/** Wyprawia wóz. Zwraca imiona tych, którzy pojechali, albo null. */
export function wyprawWoz(stan: StanGry, dane: Dane): string[] | null {
  if (stanWozu(stan, dane).brak) return null;
  const w = dane.stale.woz;
  // Jadą najmłodsi: starszy mógłby nie doczekać dnia, w którym dojedzie reszta.
  const wolni = new Set(bezczynneRece(stan));
  const jada = stan.mieszkancy
    .filter((m) => wolni.has(m.id))
    .sort((a, b) => a.wiek - b.wiek)
    .slice(0, w.ludzi);

  stan.pula.deska -= w.deska;
  wydajJedzenie(stan, w.jedzenie);
  stan.mieszkancy = stan.mieszkancy.filter((m) => !jada.includes(m));
  for (const m of jada) stan.wyprawieni.push({ imie: m.imie, wiek: m.wiek });
  return jada.map((m) => m.imie);
}
