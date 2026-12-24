/**
 * Ostoja — wóz osadników w zakładce wypraw.
 *
 * Koszt i to, czego brakuje, widać od początku gry, choć wóz wyprawia dopiero
 * Gród: brama z wypisanym warunkiem jest celem, a brama ukryta jest karą.
 *
 * Zwykły HTML (zasada 4). Zasady siedzą w `sim/woz.ts`.
 */

import type { Dane } from "../sim/budynki.ts";
import type { DefinicjaMiejsca } from "../sim/kraina.ts";
import type { StanGry } from "../sim/typy.ts";
import { zapasJedzenia } from "../sim/osada.ts";
import type { BrakDoWozu } from "../sim/woz.ts";
import { stanWozu } from "../sim/woz.ts";
import { ikona } from "./ikony.ts";
import { podmien } from "./podmien.ts";

export interface MenuWozu {
  odswiez: (stan: StanGry, miejsce: DefinicjaMiejsca) => void;
}

export function utworzMenuWozu(el: HTMLElement, dane: Dane, naWoz: () => void): MenuWozu {
  el.addEventListener("click", (zdarzenie) => {
    if ((zdarzenie.target as Element).closest("button")) naWoz();
  });

  return {
    odswiez(stan, miejsce) {
      // Z ostatniego miejsca krainy nie ma już dokąd wyprawiać.
      if (!miejsce.woz) return podmien(el, "");
      const w = stanWozu(stan, dane);
      const powody: Record<BrakDoWozu, string> = {
        stopien: "Takie wozy wyprawia dopiero Gród.",
        komplet: `Wysłane wozy: ${w.wyslane} z ${w.maks}. Na więcej ludzi tam na razie nie ma miejsca.`,
        ludnosc: `Po odjeździe wozu musi tu zostać co najmniej ${dane.stale.woz.zostajeMin} osób.`,
        deski: `Na wóz potrzeba ${w.deska} desek, a w magazynie leży ${Math.floor(stan.pula.deska)}.`,
        jedzenie: `Na drogę potrzeba ${w.jedzenie} jedzenia, a w spiżarni jest ${Math.floor(zapasJedzenia(stan))}.`,
        rece: `Pojedzie ${w.ludzi} osadników bez przydziału, a teraz jest ich ${w.wolneRece}. Wstrzymaj jakiś budynek.`,
      };
      podmien(
        el,
        `<div class="karta"><h3>${ikona("woz")}Wóz ${miejsce.woz.cel}</h3>` +
          `<p>Czworo osadników pojedzie przodem i postawi tam chatę, zanim ruszy reszta. Tutaj już nie wrócą.</p>` +
          `<p class="koszt"><span>${ikona("deska")} deski: ${w.deska}</span><span>${ikona("chleb")} jedzenie: ${w.jedzenie}</span></p>` +
          (w.brak ? `<p class="drobne">${powody[w.brak]}</p>` : `<button class="glowny">Wypraw wóz</button>`) +
          `</div>`,
      );
    },
  };
}
