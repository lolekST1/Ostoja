/**
 * Ostoja — pasek u góry: czas, ludzie, surowce.
 *
 * Zwykły HTML nałożony na canvas (zasada 4). Nie zmienia stanu gry, tylko go
 * pokazuje.
 */

import type { Dane } from "../sim/budynki.ts";
import type { PoraRoku, StanGry, Surowiec } from "../sim/typy.ts";
import { DNI_W_PORZE, SUROWCE } from "../sim/typy.ts";
import { WIEK_DOROSLOSCI, stanOsadnika } from "../sim/osada.ts";
import type { Ikona } from "./ikony.ts";
import { NAZWY_SUROWCOW, ikona } from "./ikony.ts";
import { podmien } from "./podmien.ts";

export const NAZWY_POR: Record<PoraRoku, string> = {
  wiosna: "wiosna",
  lato: "lato",
  jesien: "jesień",
  zima: "zima",
};

/** Surowce, których nie chowamy przy zerze — ich brak jest informacją. */
const ZAWSZE_WIDOCZNE: Surowiec[] = ["drewno", "deska", "jagody", "chleb"];

/**
 * Zadowolenie w trzech progach. Liczba bez koloru nic dziecku nie mówi, a pasek
 * jest jedynym miejscem, w którym tę wartość widać przez cały czas.
 */
function buzia(ile: number): Ikona {
  if (ile >= 60) return "wesolo";
  if (ile >= 30) return "srednio";
  return "smutno";
}

export function rysujPasek(el: HTMLElement, stan: StanGry, dane: Dane): void {
  const dorosli = stan.mieszkancy.filter((m) => m.wiek >= WIEK_DOROSLOSCI).length;
  const place = new Set(stan.budynki.filter((b) => !b.wybudowany).map((b) => b.id));
  const budowniczych = stan.mieszkancy.filter((m) => m.miejscePracy && place.has(m.miejscePracy)).length;

  const surowce = SUROWCE.filter((s) => stan.pula[s] > 0.5 || ZAWSZE_WIDOCZNE.includes(s))
    .map((s) => {
      const ile = Math.floor(stan.pula[s]);
      // Pełny magazyn oznacza, że nadwyżka przepada — to musi kłuć w oczy.
      const pelny = s !== "opowiesc" && ile >= stan.pojemnosc;
      const tytul = pelny ? `${NAZWY_SUROWCOW[s]}: magazyn pełny, nadwyżka przepada` : NAZWY_SUROWCOW[s];
      return (
        `<span class="surowiec${pelny ? " pelny" : ""}" title="${tytul}">${ikona(s)}` +
        `<span><b>${ile}</b><small>${NAZWY_SUROWCOW[s]}</small></span></span>`
      );
    })
    .join("");

  // „Następny osadnik: N jedzenia, za M dni" — koszt widoczny, zanim zablokuje.
  const osadnik = stanOsadnika(stan, dane);
  const czekaNa =
    osadnik.blokada === "dach"
      ? "brakuje miejsca w chacie"
      : osadnik.blokada === "jedzenie"
        ? `brakuje ${Math.ceil(osadnik.koszt - osadnik.zapas)} jedzenia`
        : osadnik.blokada === "zadowolenie"
          ? "nikt nie chce przyjść"
          : `za ${osadnik.dniDoPrzybycia} dni`;

  podmien(
    el,
    `<span class="czas">${ikona(stan.czas.pora)}<span><b>${NAZWY_POR[stan.czas.pora]}</b>` +
      `<small>rok ${stan.czas.rok + 1}, dzień ${(stan.czas.dzien % DNI_W_PORZE) + 1}</small></span></span>` +
      `<span class="ludzie" title="${dorosli} do pracy${place.size > 0 ? `, ${budowniczych} na budowie` : ""}">` +
      `${ikona("ludzie")}<span><b>${stan.mieszkancy.length}</b><small>ludzie</small></span></span>` +
      // Zadowolenie od pierwszej sekundy, bo to ono decyduje o tempie, w jakim
      // osada rośnie, a wzrost jest w tej grze jedyną nagrodą i jedynym zegarem.
      `<span class="zadowolenie">${ikona(buzia(stan.zadowolenie))}` +
      `<span><b>${Math.round(stan.zadowolenie)}</b><small>zadowolenie</small></span></span>` +
      `<span class="osadnik${osadnik.blokada ? " czeka" : ""}"><span>` +
      `<b>osadnik za ${Math.ceil(osadnik.koszt)} jedzenia</b><small>${czekaNa}</small></span></span>` +
      `<span class="surowce">${surowce}` +
      `<span class="surowiec magazyn" title="tyle każdego surowca mieści magazyn">${ikona("magazyn")}` +
      `<span><b>${stan.pojemnosc}</b><small>magazyn</small></span></span></span>`,
  );
}
