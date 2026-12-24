/**
 * Ostoja: święta pór roku.
 *
 * Cztery w roku, po jednym na porę. To druga po osadniku rzecz, na którą schodzi
 * jedzenie, i tak samo jak on jest **ceną czynu**: kto święta nie urządzi, nie
 * traci nic (zasada 9 z CLAUDE.md). Kto urządzi, ma przez dwa tygodnie wyższe
 * zadowolenie, a od niego zależy, jak szybko rozchodzi się wieść o osadzie.
 *
 * Woła to interfejs i narzędzia, nigdy tick, bo święto jest decyzją gracza.
 */

import type { DefinicjaSwieta, StanGry } from "./typy.ts";
import { DNI_W_PORZE, DNI_W_ROKU } from "./typy.ts";
import type { Dane } from "./budynki.ts";
import { wydajJedzenie, zapasJedzenia } from "./osada.ts";

export interface StanSwieta {
  /** Święto dzisiejszej pory roku. */
  def: DefinicjaSwieta;
  jedzenie: number;
  otwarte: boolean;
  /** Ile dni do początku okna. 0, gdy już trwa albo minęło. */
  dniDoPoczatku: number;
  /** Ile dni zostało na decyzję, razem z dzisiejszym. */
  dniDoKonca: number;
  obchodzone: boolean;
  stac: boolean;
}

export function stanSwieta(stan: StanGry, dane: Dane): StanSwieta {
  const def = dane.swieta.find((s) => s.pora === stan.czas.pora)!;
  const dzienPory = stan.czas.dzien % DNI_W_PORZE;
  const jedzenie = Math.ceil(stan.mieszkancy.length * def.jedzenieNaOsobe);
  return {
    def,
    jedzenie,
    otwarte: dzienPory >= def.odDnia && dzienPory <= def.doDnia,
    dniDoPoczatku: Math.max(0, def.odDnia - dzienPory),
    dniDoKonca: Math.max(0, def.doDnia - dzienPory + 1),
    // Każde święto wypada raz w roku, więc wystarczy pamiętać ostatnie.
    obchodzone: stan.swieto?.id === def.id && stan.swieto.rok === stan.czas.rok,
    stac: zapasJedzenia(stan) >= jedzenie,
  };
}

export function urzadzSwieto(stan: StanGry, dane: Dane): DefinicjaSwieta | null {
  const s = stanSwieta(stan, dane);
  if (!s.otwarte || s.obchodzone || !s.stac) return null;
  wydajJedzenie(stan, s.jedzenie);
  // Opowieści równoważą porę, w której goście schodzą się szybciej, niż rośnie
  // spiżarnia: bajarz stoi wtedy bez chleba i osada zostaje bez ulepszeń.
  stan.pula.opowiesc += s.def.opowiesci;
  stan.swieto = { id: s.def.id, rok: stan.czas.rok, dzien: stan.czas.dzien };
  return s.def;
}

/** Święto, którego nastrój jeszcze trwa. */
export function trwajaceSwieto(stan: StanGry, dane: Dane): DefinicjaSwieta | null {
  const s = stan.swieto;
  if (!s) return null;
  const minelo = (stan.czas.rok - s.rok) * DNI_W_ROKU + stan.czas.dzien - s.dzien;
  const def = dane.swieta.find((d) => d.id === s.id);
  return def && minelo < def.dniTrwania ? def : null;
}
