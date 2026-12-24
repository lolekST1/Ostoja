/**
 * Ostoja — panel „gdzie się korkuje".
 *
 * Panel budynku mówi o jednym budynku, ten mówi o całej osadzie: co ją dziś
 * blokuje i którego surowca ubywa szybciej, niż przybywa.
 *
 * Zwykły HTML (zasada 4). Niczego nie liczy — liczby przychodzą gotowe z
 * src/sim/bilans.ts, sprawdzonego narzędziem narzedzia/bilans.ts.
 */

import type { Bilans, Korek } from "../sim/bilans.ts";
import { NAZWY_SUROWCOW, ikona } from "./ikony.ts";
import { podmien } from "./podmien.ts";

/** Ile wierszy pokazać. Dłuższa lista przestaje być listą, a staje się szumem. */
const ILE_KORKOW = 6;

/** Powyżej tylu dni zapasu przestaje to być informacją dla gracza. */
const HORYZONT = 40;

function klasaKorka(k: Korek): string {
  if (k.waga >= 80) return "pilne";
  if (k.waga >= 45) return "wazne";
  return "drobne-korki";
}

function liczba(x: number): string {
  if (Math.abs(x) < 0.05) return "0";
  return (x > 0 ? "+" : "") + x.toFixed(1);
}

function dni(ile: number): string {
  const z = Math.max(1, Math.round(ile));
  return `${z} ${z === 1 ? "dzień" : "dni"}`;
}

/** Co osadę blokuje: decyzja jesieni, lista zatorów i powody zadowolenia. */
function coBlokuje(bilans: Bilans): string {
  let html = "";

  // Jedyna decyzja jesieni siedzi na samej górze, bo okno zamyka się raz w roku
  // i nie da się go odzyskać. Guzik, nie wiersz do przeczytania — bo to jest
  // czyn, a nie ostrzeżenie.
  const z = bilans.zapasy;
  if (z.otwarte && !z.zrobione) {
    html +=
      `<div class="zapasy${z.dniDoKonca <= 6 ? " pilne" : ""}">` +
      `<p>Zapasy na zimę: ${z.drewno} drewna i ${z.jedzenie} jedzenia. ` +
      `Zostało na to ${dni(z.dniDoKonca)}.</p>` +
      `<button data-zapasy${z.stac ? "" : " disabled"}>` +
      `${z.stac ? "Odłóż zapasy na zimę" : "Nie starcza jeszcze"}</button></div>`;
  } else if (z.zrobione) {
    html += `<p class="zapasy zrobione">Zapasy na zimę odłożone. Ta zima minie normalnie.</p>`;
  }

  // O zapasach mówi już blok wyżej, a dwa razy to samo to szum.
  const zatory = bilans.korki.filter((k) => k.rodzaj !== "zapasy");
  if (zatory.length === 0) {
    html += `<p class="drobne">Nic się nie zacięło. Osada pracuje pełną parą.</p>`;
  } else {
    // Kliknięcie w wiersz pokazuje winowajcę na mapie — bez tego gracz czyta
    // „Glinianka (3, 25)" i sam szuka jej wzrokiem po całej planszy.
    const wiersze = zatory.slice(0, ILE_KORKOW).map((k) =>
      k.budynekId
        ? `<li><button class="${klasaKorka(k)}" data-budynek="${k.budynekId}">${k.opis}</button></li>`
        : `<li class="${klasaKorka(k)}">${k.opis}</li>`,
    );
    html += `<ul class="korki">${wiersze.join("")}</ul>`;
    if (zatory.length > ILE_KORKOW) {
      html += `<p class="drobne">Drobniejszych zatorów: ${zatory.length - ILE_KORKOW}.</p>`;
    }
  }

  // Zadowolenie z rozpisanymi powodami. Sama liczba w pasku mówi „ile", ten
  // wiersz mówi „dlaczego" — i to on jest instrukcją, co z tym zrobić.
  const zad = bilans.zadowolenie;
  const powody = zad.skladniki.map((s) => `${s.powod} ${s.ile > 0 ? "+" : ""}${s.ile}`).join(", ");
  return (
    html +
    `<p class="drobne">Zadowolenie ${Math.round(zad.teraz)}` +
    (Math.abs(zad.cel - zad.teraz) > 0.5 ? ` (idzie do ${Math.round(zad.cel)})` : "") +
    (powody ? `: ${powody}.` : ".") +
    `</p>`
  );
}

/** Czego przybywa i ubywa każdego dnia. */
function naDzien(bilans: Bilans): string {
  // Następny osadnik nad tabelą, bo to jedyna rzecz, na którą schodzi jedzenie,
  // i jedyny powód, dla którego cała ta tabela ma znaczenie.
  const o = bilans.osadnik;
  let html =
    `<p class="osadnik${o.blokada ? " czeka" : ""}">Następny osadnik kosztuje ${Math.ceil(o.koszt)} jedzenia: ` +
    (o.blokada === "dach"
      ? "czeka na wolne miejsce w chacie."
      : o.blokada === "jedzenie"
        ? `w spiżarni ${Math.floor(o.zapas)}, brakuje ${Math.ceil(o.koszt - o.zapas)}.`
        : o.blokada === "zadowolenie"
          ? "nikt nie chce tu przyjść."
          : `przyjdzie za ${dni(o.dniDoPrzybycia ?? 1)}.`) +
    `</p>`;

  // Surowce, których nie ma i nikt ich nie rusza, tylko zaśmiecałyby tabelę.
  const widoczne = bilans.surowce.filter((p) => p.zapas > 0.5 || p.przychod > 0.05 || p.rozchod > 0.05);
  if (widoczne.length === 0) {
    html += `<p class="drobne">Pusto w magazynie.</p>`;
  } else {
    const wiersze = widoczne.map((p) => {
      const kierunek = p.netto < -0.05 ? "spada" : p.netto > 0.05 ? "rosnie" : "";
      // „Starczy na 100 dni" to nie informacja, tylko szum — sesja trwa pięć
      // lat po 96 dni, więc dopiero kilka tygodni zapasu znaczy cokolwiek.
      let uwaga = "";
      if (p.dniDoZera !== null && p.dniDoZera <= HORYZONT) uwaga = `starczy na ${dni(p.dniDoZera)}`;
      else if (p.dniDoPelna !== null && p.dniDoPelna <= HORYZONT) uwaga = `magazyn pełny za ${dni(p.dniDoPelna)}`;
      return (
        `<tr><td>${ikona(p.surowiec)} ${NAZWY_SUROWCOW[p.surowiec]}${uwaga ? `<small>${uwaga}</small>` : ""}</td>` +
        `<td>${p.przychod > 0.05 ? p.przychod.toFixed(1) : ""}</td>` +
        `<td>${p.rozchod > 0.05 ? p.rozchod.toFixed(1) : ""}</td>` +
        `<td class="${kierunek}">${liczba(p.netto)}</td></tr>`
      );
    });
    html +=
      `<table class="bilans"><thead><tr><th></th><th>przybywa</th><th>ubywa</th><th>razem</th></tr></thead>` +
      `<tbody>${wiersze.join("")}</tbody></table>`;
  }

  if (bilans.nieobsadzoneMiejsca > 0) {
    html +=
      `<p class="drobne">Nieobsadzonych miejsc pracy: ${bilans.nieobsadzoneMiejsca}. ` +
      `Ludzi dostają najpierw budynki postawione wcześniej.</p>`;
  }
  return html;
}

export interface PanelKorkow {
  odswiez: (bilans: Bilans) => void;
}

export function utworzKorki(
  el: HTMLElement,
  naBudynek: (id: string) => void,
  naZapasy: () => void,
): PanelKorkow {
  el.innerHTML =
    `<div class="blokuje"></div>` +
    `<details open><summary>Na dzień</summary><div class="na-dzien"></div></details>`;
  const blokuje = el.querySelector(".blokuje")!;
  const bilansDnia = el.querySelector(".na-dzien")!;

  el.addEventListener("click", (zdarzenie) => {
    const guzik = (zdarzenie.target as Element).closest("button");
    if (guzik?.dataset.budynek) naBudynek(guzik.dataset.budynek);
    else if (guzik?.dataset.zapasy !== undefined) naZapasy();
  });

  return {
    odswiez(bilans) {
      podmien(blokuje, coBlokuje(bilans));
      podmien(bilansDnia, naDzien(bilans));
    },
  };
}
