/**
 * Ostoja — panel zaznaczonego budynku.
 *
 * Pokazuje to, czego z mapy nie widać: ilu ludzi tu pracuje, ile zostało w
 * zasięgu i dlaczego budynek stoi. O całej osadzie mówi panel „gdzie się
 * korkuje", tu chodzi o jeden budynek pod kursorem.
 *
 * Zwykły HTML (zasada 4). Zmiany stanu idą przez przekazane akcje, panel sam
 * niczego nie przestawia.
 */

import type { Dane } from "../sim/budynki.ts";
import { efektywnaReceptura, pole as polePo } from "../sim/budynki.ts";
import type { Budynek, StanGry, Surowiec, Teren } from "../sim/typy.ts";
import { zasobWZasiegu } from "../sim/swiat.ts";
import { NAZWY_SUROWCOW, ikona, miniatura } from "./ikony.ts";
import { podmien } from "./podmien.ts";

const NAZWY_TERENU: Record<Teren, string> = {
  las: "Las",
  laka: "Łąka",
  glina: "Złoże gliny",
  woda: "Woda",
  skala: "Skała",
  ziemia: "Goła ziemia",
};

export interface AkcjePanelu {
  wstrzymaj: (b: Budynek) => void;
  anuluj: (b: Budynek) => void;
  rozbierz: (b: Budynek) => void;
  zamknij: () => void;
}

export interface Panel {
  odswiez: (
    stan: StanGry,
    budynek: Budynek | null,
    kafelek: { teren: Teren; zasob: number } | null,
  ) => void;
}

function receptura(dane: Dane, stan: StanGry, b: Budynek): string {
  const rec = efektywnaReceptura(dane, stan.ulepszenia, b.typ);
  if (!rec) return "";
  const strona = (k: Record<string, number | undefined>) =>
    Object.entries(k)
      .map(([s, ile]) => `<span title="${NAZWY_SUROWCOW[s as Surowiec]}">${ile} ${ikona(s as Surowiec)}</span>`)
      .join(" + ");
  const wejscie = strona(rec.wejscie);
  return (
    `<p class="receptura">${wejscie ? `${wejscie} → ` : ""}${strona(rec.wyjscie)} ` +
    `<small>co ${rec.dni === 1 ? "dzień" : `${rec.dni} dni`}</small></p>`
  );
}

function opisBudynku(stan: StanGry, dane: Dane, budynek: Budynek): string {
  const def = dane.budynki[budynek.typ];
  const w: string[] = [];

  if (!budynek.wybudowany) {
    const proc = Math.round(budynek.postep * 100);
    w.push(
      `<div class="postep"><i style="width:${proc}%"></i></div>`,
      `<p>Plac budowy: <b>${proc}%</b> z ${def.dniBudowy} dniówek pracy.</p>`,
      budynek.pracownicy.length > 0
        ? `<p>Buduje <b>${budynek.pracownicy.length}</b> ${budynek.pracownicy.length === 1 ? "osoba" : "osoby"}.</p>`
        : `<p class="uwaga">Czeka w kolejce, bo najpierw skończy się poprzednia budowa.</p>`,
    );
    return w.join("");
  }

  if (def.miejscaPracy > 0) {
    const brakRak = budynek.pracownicy.length < def.miejscaPracy;
    w.push(
      `<p>Pracuje <b>${budynek.pracownicy.length}</b> z ${def.miejscaPracy}` +
        (brakRak ? `, <span class="uwaga">brakuje rąk</span>` : "") +
        `.</p>`,
    );
    // Ludzie trafiają do budynków w kolejności stawiania. Budynek postawiony
    // późno potrafi nie dostać nikogo i to jest najczęstsze „dlaczego to nie
    // działa" w całej grze.
    if (brakRak) {
      w.push(
        `<p class="drobne">Ludzi dostają najpierw budynki postawione wcześniej. ` +
          `Wstrzymaj któryś z nich, żeby zwolnić ręce.</p>`,
      );
    }
  }

  w.push(receptura(dane, stan, budynek));

  if (def.zbiera) {
    const zostalo = zasobWZasiegu(stan, dane, budynek.typ, budynek);
    w.push(
      `<p>W zasięgu: <b>${Math.round(zostalo)}</b> ` +
        (def.wyczerpuje ? NAZWY_SUROWCOW[def.zbiera === "las" ? "drewno" : "glina"] : `kafelków lasu`) +
        `.</p>`,
    );
    if (budynek.brakZasobu) w.push(`<p class="uwaga">Nie ma już czego brać w tym kręgu.</p>`);
  }

  // Gajówka nie ma receptury ani zbioru, więc bez tej linijki panel milczy
  // o jedynej rzeczy, którą robi.
  if (budynek.typ === "gajowka") {
    const sadzi = polePo(dane, stan.ulepszenia, "gajowka", "sadziDrzew");
    const mod = dane.stale.moznikiPorRoku?.gajowka?.[stan.czas.pora] ?? 1;
    w.push(
      `<p>Sadzi <b>${(sadzi * mod).toFixed(1)}</b> drzewa dziennie (wiosną podwójnie, zimą nic).</p>`,
      `<p class="drobne">Sadzi w swoim kręgu: najpierw odnawia pniaki, potem zalesia wolną łąkę.</p>`,
    );
  }

  if (budynek.zablokowanyPrzez === "leszy") {
    w.push(`<p class="uwaga">Leszy wstrzymał wyrąb. Sadź drzewa.</p>`);
  }
  if (budynek.typ === "chata") {
    const mieszka = stan.mieszkancy.filter((m) => m.dom === budynek.id).length;
    const miejsc = polePo(dane, stan.ulepszenia, "chata", "mieszkancow");
    w.push(`<p>Mieszka <b>${mieszka}</b> z ${miejsc}.</p>`);
    // Wolne łóżko to zaproszenie dla osadnika, nie pusta liczba — bez tego
    // zdania gracz nie ma skąd wiedzieć, po co stawiać chatę na zapas.
    if (mieszka < miejsc) {
      w.push(
        `<p class="drobne">Wolne miejsce czeka na osadnika. ` +
          `Przyjdzie, gdy w spiżarni będzie dość jedzenia na drogę.</p>`,
      );
    }
  }
  if (budynek.typ === "magazyn") {
    w.push(`<p>Dokłada ${def.pojemnosc} miejsca na każdy surowiec.</p>`);
  }
  return w.join("");
}

export function utworzPanel(el: HTMLElement, dane: Dane, akcje: AkcjePanelu): Panel {
  el.innerHTML = `<button class="zamknij" aria-label="Zamknij">×</button><div class="tresc"></div><div class="guziki"></div>`;
  const tresc = el.querySelector(".tresc")!;
  const guziki = el.querySelector(".guziki")!;
  let pokazywany: Budynek | null = null;

  el.addEventListener("click", (zdarzenie) => {
    const guzik = (zdarzenie.target as Element).closest("button");
    if (!guzik) return;
    if (guzik.classList.contains("zamknij")) return akcje.zamknij();
    if (!pokazywany) return;
    // Rozbiórka na dwa kliknięcia. Jedno wystarczyłoby, żeby dziecko rozebrało
    // młyn, w który włożyło pół roku, zanim zdąży zrozumieć, co nacisnęło.
    if (guzik.dataset.akcja === "rozbierz" && !guzik.classList.contains("ostrzega")) {
      guzik.textContent = "Na pewno? Kliknij jeszcze raz";
      guzik.classList.add("ostrzega");
      return;
    }
    akcje[guzik.dataset.akcja as "wstrzymaj" | "anuluj" | "rozbierz"](pokazywany);
  });

  return {
    odswiez(stan, budynek, kafelek) {
      pokazywany = budynek;
      el.classList.toggle("widoczny", budynek !== null || kafelek !== null);
      if (!budynek) {
        podmien(guziki, "");
        podmien(
          tresc,
          kafelek
            ? `<h2>${NAZWY_TERENU[kafelek.teren]}</h2>` +
                (kafelek.zasob > 0 ? `<p class="drobne">Zostało tu jeszcze ${Math.round(kafelek.zasob)}.</p>` : "")
            : "",
        );
        return;
      }
      podmien(
        tresc,
        `<h2>${miniatura(dane, budynek.typ)}${dane.budynki[budynek.typ].nazwa}</h2>` +
          opisBudynku(stan, dane, budynek),
      );
      // Guziki osobno od treści: liczby w treści zmieniają się co dzień, a „Na
      // pewno?” ma doczekać drugiego kliknięcia. Identyfikator w znaczniku pilnuje,
      // żeby nie doczekało go przy innym budynku.
      podmien(
        guziki,
        budynek.wybudowany
          ? `<button data-akcja="wstrzymaj">${budynek.wstrzymany ? "Wznów" : "Wstrzymaj"}</button>` +
              `<button data-akcja="rozbierz" data-id="${budynek.id}">Rozbierz</button>`
          : `<button data-akcja="anuluj">Zwiń budowę (surowce wracają)</button>`,
      );
    },
  };
}
