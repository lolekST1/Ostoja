/**
 * Ostoja — zakładka ze świętami.
 *
 * Cztery w roku i żadne nie jest obowiązkowe, dlatego zakładka zaprasza,
 * a nie ponagla: pominięte święto nic nie kosztuje (zasada 9 z CLAUDE.md).
 *
 * Zwykły HTML (zasada 4). Zasady siedzą w `sim/swieta.ts`, teksty w `dane/swieta.json`.
 */

import type { Dane } from "../sim/budynki.ts";
import type { StanGry } from "../sim/typy.ts";
import { stanSwieta, trwajaceSwieto } from "../sim/swieta.ts";
import { zapasJedzenia } from "../sim/osada.ts";
import { ikona } from "./ikony.ts";
import { podmien } from "./podmien.ts";
import { NAZWY_POR } from "./pasek.ts";

export interface MenuSwiat {
  /** Zwraca true, gdy święto można urządzić już teraz: zakładka dostaje kropkę. */
  odswiez: (stan: StanGry) => boolean;
}

export function utworzMenuSwiat(el: HTMLElement, dane: Dane, naSwieto: () => void): MenuSwiat {
  el.innerHTML = `<h2>Święta</h2><div class="dzis"></div><div class="lista"></div>`;
  const dzis = el.querySelector(".dzis")!;
  const lista = el.querySelector(".lista")!;
  el.addEventListener("click", (zdarzenie) => {
    if ((zdarzenie.target as Element).closest("button")) naSwieto();
  });

  return {
    odswiez(stan) {
      const s = stanSwieta(stan, dane);
      const trwa = trwajaceSwieto(stan, dane);
      const mozna = s.otwarte && !s.obchodzone && s.stac;

      let stopka: string;
      if (s.obchodzone) {
        stopka = `<p class="dobrze">${s.def.poSwiecie}</p>`;
      } else if (s.otwarte) {
        stopka =
          `<p>Poczęstunek dla wszystkich: <b>${s.jedzenie}</b> jedzenia. ` +
          `Zadowolenie wzrośnie o ${s.def.zadowolenie} na ${s.def.dniTrwania} dni, ` +
          `a przy ogniu przybędzie opowieści: ${s.def.opowiesci}.</p>` +
          `<button class="glowny"${mozna ? "" : " disabled"}>` +
          (mozna ? "Urządź święto" : `W spiżarni jest ${Math.floor(zapasJedzenia(stan))}`) +
          `</button>` +
          `<p class="drobne">Dni na decyzję: ${s.dniDoKonca}. Kto nie świętuje, niczego nie traci.</p>`;
      } else {
        stopka = `<p class="drobne">${s.def.czeka}${s.dniDoPoczatku > 0 ? ` Dni do święta: ${s.dniDoPoczatku}.` : " W tym roku już minęło."}</p>`;
      }
      podmien(
        dzis,
        `<div class="karta swieto${trwa ? " trwa" : ""}"><h3>${ikona(s.def.pora)}${s.def.nazwa}</h3><p>${s.def.opis}</p>${stopka}</div>`,
      );
      podmien(
        lista,
        `<p class="drobne">Pozostałe święta w roku</p>` +
          dane.swieta
            .filter((d) => d.id !== s.def.id)
            .map((d) => `<p class="wpis">${ikona(d.pora)}<span><b>${d.nazwa}</b><small>${NAZWY_POR[d.pora]}</small></span></p>`)
            .join(""),
      );
      return mozna;
    },
  };
}
