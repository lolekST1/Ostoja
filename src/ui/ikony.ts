/**
 * Ostoja — obrazki w interfejsie.
 *
 * Malowane tym samym pędzlem co mapa, raz przy pierwszym użyciu. Miniatura chaty
 * w menu budowy to dokładnie ta chata, która potem stanie na łące.
 */

import type { Dane } from "../sim/budynki.ts";
import type { PoraRoku, Surowiec, TypBudynku } from "../sim/typy.ts";
import { rysunekBudynku } from "../render/budynki.ts";
import type { C, Pkt } from "../render/pedzel.ts";
import {
  beczka, ciemniej, jasniej, kolo, koszyk, kreska, losRysunku, ognisko, przejscie, stertaBali,
  wielokat, worek,
} from "../render/pedzel.ts";
import { rysunekPostaci } from "../render/postacie.ts";
import { rysunekDrzewa } from "../render/przyroda.ts";

export const NAZWY_SUROWCOW: Record<Surowiec, string> = {
  drewno: "drewno",
  deska: "deski",
  glina: "glina",
  cegla: "cegły",
  zboze: "zboże",
  maka: "mąka",
  jagody: "jagody",
  ryba: "ryby",
  chleb: "chleb",
  opowiesc: "opowieści",
};

export type Ikona =
  | Surowiec | PoraRoku
  | "ludzie" | "wesolo" | "srednio" | "smutno" | "magazyn"
  | "budowa" | "wyprawy" | "ulepszenia" | "swieta" | "korki" | "woz"
  | "kodeks" | "droga" | "dzwiek" | "cisza" | "menu";

const los = () => losRysunku(3);

function klos(c: C, x: number, y: number, kat: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(kat);
  kreska(c, [[0, 9], [0, -8]], "#b98a2c", 1);
  for (let i = 0; i < 5; i++) {
    for (const s of [-1, 1]) kolo(c, s * 1.7, -7 + i * 2.7, 1.5, 2, i % 2 ? "#e8b840" : "#f8d868");
  }
  kolo(c, 0, -9.4, 1.4, 2.2, "#f8d868");
  c.restore();
}

function buzia(c: C, barwa: string, usta: number): void {
  kolo(c, 0, 0, 10, 10, przejscie(c, [-6, -8], [6, 9], [jasniej(barwa, 0.5), barwa, ciemniej(barwa, 0.25)]));
  for (const x of [-3.4, 3.4]) kolo(c, x, -2, 1.3, 1.7, "#3a2418");
  c.beginPath();
  c.moveTo(-4.6, 3.4 - usta * 0.4);
  c.quadraticCurveTo(0, 3.4 + usta, 4.6, 3.4 - usta * 0.4);
  c.strokeStyle = "#3a2418";
  c.lineWidth = 1.6;
  c.lineCap = "round";
  c.stroke();
}

function glosnik(c: C): void {
  wielokat(c, [[-9, -3.4], [-4.6, -3.4], [1, -8.4], [1, 8.4], [-4.6, 3.4], [-9, 3.4]], przejscie(c, [-9, -8], [1, 8], ["#fbe9c0", "#d0a660"]));
}

/** Każda ikona mieści się w polu od -12 do 12. */
const MALUJ: Record<Ikona, (c: C) => void> = {
  drewno: (c) => stertaBali(c, los(), -10.5, 8, 3, 3.5),
  deska(c) {
    for (let i = 0; i < 4; i++) {
      const y = 6 - i * 4;
      wielokat(c, [[-10, y], [7, y - 3], [10, y - 1], [-7, y + 2]], jasniej("#d9a662", i * 0.12));
      wielokat(c, [[-10, y], [-7, y + 2], [-7, y + 4.6], [-10, y + 2.6]], "#8a5a30");
      wielokat(c, [[-7, y + 2], [10, y - 1], [10, y + 1.6], [-7, y + 4.6]], "#b07a40");
    }
  },
  glina(c) {
    wielokat(c, [[-10, 7], [-7, -3], [-1, -8], [6, -4], [10, 7], [0, 9]], przejscie(c, [-8, -8], [8, 8], ["#f2b288", "#c87a4c", "#83462f"]));
    kreska(c, [[-5, 0], [-2, 4]], "#8f5034", 0.9);
    kreska(c, [[3, -2], [5, 3]], "#8f5034", 0.9);
  },
  cegla(c) {
    for (const [x, y] of [[-10.5, 1], [0.5, 1], [-5, -6.5]]) {
      wielokat(c, [[x, y], [x + 10, y], [x + 10, y + 6.4], [x, y + 6.4]], przejscie(c, [x, y], [x + 10, y + 6], ["#e08058", "#b04e36"]));
      kreska(c, [[x + 0.6, y + 0.7], [x + 9.4, y + 0.7]], "#f4ac84", 0.9);
    }
  },
  zboze(c) {
    klos(c, -4, 2, -0.35);
    klos(c, 4, 2, 0.35);
    klos(c, 0, 0, 0);
    kreska(c, [[-3, 7], [3, 7]], "#b8432f", 1.8);
  },
  maka: (c) => worek(c, 0, 3, 7.6, "#ece0c4"),
  jagody: (c) => koszyk(c, los(), -9, 0, 18, ["#3d3a86", "#5a4aa8", "#c9362f"]),
  ryba(c) {
    kolo(c, -1, 0, 8, 4.6, przejscie(c, [0, -5], [0, 5], ["#8ab8c8", "#dcecec"]));
    wielokat(c, [[5, 0], [11, -5], [11, 5]], "#6a9ab0");
    kolo(c, -5, -1, 0.9, 0.9, "#20303a");
  },
  chleb(c) {
    kolo(c, 0, 1, 10, 7, przejscie(c, [0, -6], [0, 8], ["#f6c878", "#cf8a3c", "#8e5026"]));
    for (const x of [-4.6, 0, 4.6]) kreska(c, [[x - 1.6, -2.8], [x + 1.4, 1.2]], "#fbe6b4", 1.5);
  },
  opowiesc(c) {
    wielokat(c, [[-10, -6], [0, -4], [0, 8], [-10, 6]], przejscie(c, [-10, 0], [0, 0], ["#fff4d8", "#e2caa0"]));
    wielokat(c, [[10, -6], [0, -4], [0, 8], [10, 6]], przejscie(c, [0, 0], [10, 0], ["#e2caa0", "#fff4d8"]));
    for (let i = 0; i < 3; i++) {
      kreska(c, [[-8, -2.4 + i * 2.8], [-2, -1.2 + i * 2.8]], "#9a6a44", 0.9);
      kreska(c, [[8, -2.4 + i * 2.8], [2, -1.2 + i * 2.8]], "#9a6a44", 0.9);
    }
    kreska(c, [[-10, 6.6], [0, 8.6], [10, 6.6]], "#b8432f", 1.6);
  },

  wiosna(c) {
    kreska(c, [[0, 11], [0, 0]], "#5a9a3c", 1.8);
    for (let i = 0; i < 5; i++) kolo(c, Math.cos(i * 1.257 - 1.57) * 5, -3 + Math.sin(i * 1.257 - 1.57) * 5, 3.5, 3.5, "#fbb4cc");
    kolo(c, 0, -3, 2.6, 2.6, "#ffd84a");
  },
  lato(c) {
    for (let i = 0; i < 12; i++) {
      const k = (i / 12) * Math.PI * 2;
      kreska(c, [[Math.cos(k) * 7.6, Math.sin(k) * 7.6], [Math.cos(k) * 11, Math.sin(k) * 11]], "#f6b830", 1.8);
    }
    kolo(c, 0, 0, 6.4, 6.4, przejscie(c, [-4, -5], [4, 6], ["#fff0a0", "#f6b830"]));
  },
  jesien(c) {
    const p: Pkt[] = [[0, -11], [2.6, -5], [8.6, -7], [6.4, -1], [11, 2], [4.6, 4], [3, 8], [0, 5.6], [-3, 8], [-4.6, 4], [-11, 2], [-6.4, -1], [-8.6, -7], [-2.6, -5]];
    wielokat(c, p, przejscie(c, [-8, -8], [8, 8], ["#f8b848", "#d8602a"]));
    kreska(c, [[0, -7], [0, 11]], "#8a3a1c", 1.1);
  },
  zima(c) {
    for (let i = 0; i < 3; i++) {
      c.save();
      c.rotate((i * Math.PI) / 3);
      kreska(c, [[0, -11], [0, 11]], "#a8d4f0", 1.8);
      for (const s of [-1, 1]) kreska(c, [[-3, s * 9.6], [0, s * 6.4], [3, s * 9.6]], "#a8d4f0", 1.5);
      c.restore();
    }
  },

  ludzie(c) {
    c.save();
    c.scale(0.8, 0.8);
    c.translate(-6, 13);
    rysunekPostaci(true, "zbiory", 0).maluj(c);
    c.translate(11, 0);
    rysunekPostaci(false, "las", 0).maluj(c);
    c.restore();
  },
  wesolo: (c) => buzia(c, "#9ccc52", 5),
  srednio: (c) => buzia(c, "#f2c444", 1),
  smutno: (c) => buzia(c, "#e8784a", -3.6),
  magazyn: (c) => beczka(c, -7, -9, 14, 18),

  budowa(c) {
    kreska(c, [[-7, 9], [4, -4]], "#a87644", 3);
    wielokat(c, [[-1.6, -7.4], [3.6, -11.6], [11, -3.6], [6, 0.8]], przejscie(c, [0, -10], [10, 0], ["#e4e9ee", "#7c8694"]));
  },
  wyprawy(c) {
    kreska(c, [[-8, 10], [6, -10]], "#8a5c34", 2);
    kolo(c, -1, 0, 6.4, 6, przejscie(c, [-5, -5], [5, 6], ["#e8b468", "#a06a34"]));
    wielokat(c, [[-7, -1.6], [5, -1.6], [2.4, 3.4], [-4.4, 3.4]], "#7e5028");
    kolo(c, -1, 1.6, 1.1, 1.1, "#f6d880");
  },
  ulepszenia(c) {
    const p: Pkt[] = [];
    for (let i = 0; i < 10; i++) {
      const k = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? 4.8 : 11;
      p.push([Math.cos(k) * r, Math.sin(k) * r + 0.8]);
    }
    wielokat(c, p, przejscie(c, [-6, -9], [6, 9], ["#fff0a0", "#f2b430", "#c87a20"]));
  },
  swieta(c) {
    c.translate(0, 5);
    ognisko(c, los(), 0, 1, 9.4);
  },
  korki(c) {
    kreska(c, [[0, -11], [0, 11]], "#7c5432", 2.4);
    wielokat(c, [[-9, -9], [6, -9], [10.6, -5.4], [6, -1.8], [-9, -1.8]], przejscie(c, [0, -9], [0, -2], ["#e8bc80", "#b98450"]));
    wielokat(c, [[9, 0.6], [-6, 0.6], [-10.6, 4.2], [-6, 7.8], [9, 7.8]], przejscie(c, [0, 0], [0, 8], ["#e8bc80", "#b98450"]));
  },
  woz(c) {
    wielokat(c, [[-10, 1], [10, 1], [8.6, 6], [-8.6, 6]], "#a06c3c");
    c.beginPath();
    c.moveTo(-9.6, 1);
    c.bezierCurveTo(-11, -13, 11, -13, 9.6, 1);
    c.fillStyle = przejscie(c, [-8, -10], [9, 1], ["#fffaf0", "#d8c49c"]);
    c.fill();
    for (const x of [-5.4, 5.4]) {
      kolo(c, x, 7, 4, 4, "#4f3220");
      kolo(c, x, 7, 2.2, 2.2, "#c08a52");
    }
  },

  kodeks(c) {
    wielokat(c, [[-8, -10], [8, -10], [8, 10], [-8, 10]], przejscie(c, [-8, -10], [8, 10], ["#c85a3e", "#8a2c24"]));
    kreska(c, [[-5, -10], [-5, 10]], "#6a1f1a", 1.4);
    kolo(c, 1.6, 0, 4, 4, "#f0c860");
    kolo(c, 1.6, 0, 2.2, 2.2, "#a83a2c");
  },
  droga(c) {
    wielokat(c, [[-11, -7], [-4, -9.6], [4, -7], [11, -9.6], [11, 7], [4, 9.6], [-4, 7], [-11, 9.6]], przejscie(c, [-10, 0], [10, 0], ["#fdf0cc", "#e0c48c"]));
    kreska(c, [[-7, 5], [-3, 0], [2, 2.4], [6, -4]], "#b8432f", 1.6);
    kolo(c, 6.4, -4.6, 1.8, 1.8, "#4d7a35");
  },
  dzwiek(c) {
    glosnik(c);
    for (const r of [4.4, 8]) {
      c.beginPath();
      c.arc(1.6, 0, r, -0.85, 0.85);
      c.strokeStyle = "#f0c860";
      c.lineWidth = 1.7;
      c.stroke();
    }
  },
  cisza(c) {
    glosnik(c);
    kreska(c, [[4, -4], [10.4, 4]], "#e8784a", 2);
    kreska(c, [[10.4, -4], [4, 4]], "#e8784a", 2);
  },
  menu(c) {
    for (const y of [-6, 0, 6]) kreska(c, [[-8, y], [8, y]], "#fbe9c0", 2.4);
  },
};

const gotowe = new Map<string, string>();

function namaluj(klucz: string, szer: number, wys: number, maluj: (c: C) => void): string {
  let adres = gotowe.get(klucz);
  if (!adres) {
    const plotno = document.createElement("canvas");
    plotno.width = szer;
    plotno.height = wys;
    maluj(plotno.getContext("2d")!);
    adres = plotno.toDataURL();
    gotowe.set(klucz, adres);
  }
  return adres;
}

/** Ikona jako gotowy znacznik. Opis pusty, bo obok zawsze stoi słowo albo tytuł. */
export function ikona(nazwa: Ikona): string {
  const adres = namaluj(nazwa, 72, 72, (c) => {
    c.scale(3, 3);
    c.translate(12, 12);
    MALUJ[nazwa](c);
  });
  return `<img class="ikona" src="${adres}" alt="" draggable="false">`;
}

export function miniatura(dane: Dane, typ: TypBudynku): string {
  const { szerokosc, wysokosc } = dane.budynki[typ];
  const r = rysunekBudynku(typ, szerokosc, wysokosc, "lato");
  const adres = namaluj(`miniatura ${typ}`, 168, 168, (c) => {
    // Kapliczka zajmuje jeden kafelek i bez granicy powiększenia byłaby plamą.
    const s = Math.min(168 / (r.szer - 6), 168 / (r.wys - 4), 2.6);
    c.translate((168 - (r.szer - 8) * s) / 2, 168 - r.wys * s);
    c.scale(s, s);
    c.translate(r.kx, r.ky);
    r.maluj(c);
  });
  return `<img class="miniatura" src="${adres}" alt="" draggable="false">`;
}

/** Drzewa w ekranach opowieści: brama z boru po bokach pergaminu. */
export function drzewko(gatunek: "swierk" | "dab" | "brzoza", pora: PoraRoku): string {
  const r = rysunekDrzewa(gatunek, pora, 1);
  return namaluj(`${gatunek} ${pora}`, r.szer * 5, r.wys * 5, (c) => {
    c.scale(5, 5);
    c.translate(r.kx, r.ky);
    r.maluj(c);
  });
}
