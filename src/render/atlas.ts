/**
 * Ostoja: arkusze z rysunkami.
 *
 * Przy starcie każdy rysunek maluje się raz, w trzykrotnym powiększeniu, na
 * wspólnych płótnach 2048×2048. Potęga dwójki jest konieczna: tylko dla takich
 * tekstur karta graficzna robi pomniejszone kopie, a bez nich oddalony las migocze.
 */

import type Phaser from "phaser";

import type { Dane } from "../sim/budynki.ts";
import type { PoraRoku, TypBudynku } from "../sim/typy.ts";
import { OGNISKO, SKRZYDLA, WOZ, rysunekBudynku, rysunekPlacu, rysunekRusztowania } from "./budynki.ts";
import type { Rysunek } from "./pedzel.ts";
import { kolo, kreska, przejscie, wielokat } from "./pedzel.ts";
import { KLATEK, ROLE, rysunekPostaci } from "./postacie.ts";
import {
  DROBIAZGI, DRZEWA, WARIANTOW, rysunekDrobiazgu, rysunekDrzewa, rysunekGliny, rysunekPniaka,
  rysunekSadzonki, rysunekSkaly,
} from "./przyroda.ts";

/** Ile pikseli rysunku przypada na piksel świata. */
export const SKALA = 3;
const BOK = 2048;
const ODSTEP = 6;
export const PORY: PoraRoku[] = ["wiosna", "lato", "jesien", "zima"];
export const WARIANTOW_CHATY = 3;

export interface Klatka {
  tekstura: string;
  kx: number;
  ky: number;
}
export type Atlas = Map<string, Klatka>;

/** Budynek zmienia się tylko od śniegu, a pole z każdą porą roku. */
export function kluczBudynku(typ: TypBudynku, pora: PoraRoku, wariant: number): string {
  return `${typ}_${typ === "pole" || pora === "zima" ? pora : "lato"}_${wariant}`;
}

function plamka(r: number, kolory: [number, string][]): Rysunek {
  return {
    szer: r * 2, wys: r * 2, kx: r, ky: r,
    maluj(c) {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      for (const [t, k] of kolory) g.addColorStop(t, k);
      kolo(c, 0, 0, r, r, g);
    },
  };
}

/** Tabliczka nad budynkiem: brak zasobu, wstrzymanie albo leszy. */
function tabliczka(barwy: [string, string], znak: (c: CanvasRenderingContext2D) => void): Rysunek {
  return {
    szer: 24, wys: 28, kx: 12, ky: 26,
    maluj(c) {
      wielokat(c, [[-3.4, -7], [3.4, -7], [0, -1]], barwy[1]);
      kolo(c, 0, -14, 9.4, 9.4, "#3a2418");
      kolo(c, 0, -14, 8.2, 8.2, przejscie(c, [-6, -22], [6, -6], barwy));
      znak(c);
    },
  };
}

export function zbudujAtlas(scena: Phaser.Scene, dane: Dane): Atlas {
  const doMalowania: [string, Rysunek][] = [];
  const dodaj = (nazwa: string, r: Rysunek): void => void doMalowania.push([nazwa, r]);

  const rozmiary = new Set<string>();
  for (const [typ, def] of Object.entries(dane.budynki) as [TypBudynku, Dane["budynki"][TypBudynku]][]) {
    const { szerokosc: s, wysokosc: w } = def;
    for (const pora of typ === "pole" ? PORY : (["lato", "zima"] as PoraRoku[])) {
      for (let i = 0; i < (typ === "chata" ? WARIANTOW_CHATY : 1); i++) {
        dodaj(kluczBudynku(typ, pora, i), rysunekBudynku(typ, s, w, pora, i));
      }
    }
    if (rozmiary.has(`${s}x${w}`)) continue;
    rozmiary.add(`${s}x${w}`);
    dodaj(`plac_${s}x${w}`, rysunekPlacu(s, w));
    dodaj(`rusztowanie_${s}x${w}`, rysunekRusztowania(s, w));
  }
  dodaj("skrzydla", SKRZYDLA);
  dodaj("woz", WOZ);
  dodaj("ognisko", OGNISKO);

  for (const pora of PORY) {
    for (let i = 0; i < WARIANTOW; i++) {
      for (const d of DRZEWA) dodaj(`${d}${i}_${pora}`, rysunekDrzewa(d, pora, i));
    }
    dodaj(`sadzonka_${pora}`, rysunekSadzonki(pora));
    for (const d of DROBIAZGI) dodaj(`${d}_${pora}`, rysunekDrobiazgu(d, pora));
    // Kamień zmienia się tylko od śniegu, ale osobny klucz na każdą porę
    // zwalnia scenę z pamiętania, co się zmienia, a co nie.
    for (let i = 0; i < 3; i++) {
      dodaj(`skala${i}_${pora}`, rysunekSkaly(pora, i));
      dodaj(`glina${i}_${pora}`, rysunekGliny(pora, i));
      dodaj(`pniak${i}_${pora}`, rysunekPniaka(pora, i));
    }
  }

  for (const rola of ROLE) {
    for (const plec of ["k", "m"]) {
      for (let k = 0; k < KLATEK; k++) dodaj(`${plec}_${rola}_${k}`, rysunekPostaci(plec === "k", rola, k));
    }
  }

  dodaj("dym", plamka(14, [[0, "rgba(255,252,246,.85)"], [0.5, "rgba(236,232,232,.42)"], [1, "rgba(220,220,230,0)"]]));
  dodaj("blask", plamka(40, [[0, "rgba(255,255,255,.9)"], [0.35, "rgba(255,255,255,.34)"], [1, "rgba(255,255,255,0)"]]));
  dodaj("chmura", {
    szer: 220, wys: 130, kx: 110, ky: 65,
    maluj(c) {
      for (const [x, y, r] of [[-54, 8, 46], [0, -10, 60], [56, 8, 44], [18, 20, 40], [-26, 22, 36]]) {
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(14,20,44,.5)");
        g.addColorStop(1, "rgba(14,20,44,0)");
        kolo(c, x, y, r, r, g);
      }
    },
  });
  dodaj("platek", plamka(2.4, [[0, "#ffffff"], [0.5, "rgba(255,255,255,.9)"], [1, "rgba(255,255,255,0)"]]));
  dodaj("lisc", {
    szer: 8, wys: 8, kx: 4, ky: 4,
    maluj(c) {
      wielokat(c, [[-3, 0], [-0.6, -1.9], [3, 0], [-0.6, 1.9]], "#ffffff");
      kreska(c, [[-3.4, 0], [2.4, 0]], "rgba(90,50,30,.5)", 0.4);
    },
  });
  dodaj("ptak", {
    szer: 18, wys: 12, kx: 9, ky: 6,
    maluj(c) {
      kreska(c, [[-7.4, -2.6], [-3.4, -1.6], [0, 1]], "#2c2a38", 1.5);
      kreska(c, [[7.4, -2.6], [3.4, -1.6], [0, 1]], "#2c2a38", 1.5);
      kolo(c, 0, 1.1, 1.3, 1.9, "#f4f2ee");
    },
  });

  dodaj("znak_brak", tabliczka(["#ffe08a", "#e09a2c"], (c) => {
    kreska(c, [[0, -18.6], [0, -12.8]], "#5a2a14", 2.4);
    kolo(c, 0, -9.6, 1.4, 1.4, "#5a2a14");
  }));
  dodaj("znak_pauza", tabliczka(["#f6ecd4", "#bfa982"], (c) => {
    for (const x of [-2.6, 2.6]) kreska(c, [[x, -17.4], [x, -10.8]], "#5a4030", 2.4);
  }));
  dodaj("znak_leszy", tabliczka(["#c8f0a0", "#4f9a54"], (c) => {
    c.beginPath();
    c.moveTo(-5, -10);
    c.quadraticCurveTo(-4, -19, 5, -18.6);
    c.quadraticCurveTo(5, -10, -5, -10);
    c.fillStyle = "#1f5a34";
    c.fill();
    kreska(c, [[-5.4, -9.4], [3, -16.8]], "#d6f4b4", 0.9);
  }));

  // Układanie półkami, od najwyższych: rysunki o podobnej wysokości stoją obok
  // siebie i na arkuszu prawie nie zostaje pustego miejsca.
  doMalowania.sort((a, b) => b[1].wys - a[1].wys);
  const atlas: Atlas = new Map();
  let nr = -1;
  let c!: CanvasRenderingContext2D;
  let tekstura!: Phaser.Textures.Texture;
  let plotno!: HTMLCanvasElement;
  let x = BOK;
  let y = BOK;
  let polka = 0;
  const wyslij = (): void => {
    if (nr >= 0) (tekstura as Phaser.Textures.CanvasTexture).refresh();
  };

  for (const [nazwa, r] of doMalowania) {
    const w = Math.ceil(r.szer * SKALA);
    const h = Math.ceil(r.wys * SKALA);
    if (x + w + ODSTEP > BOK) {
      x = ODSTEP;
      y += polka + ODSTEP;
      polka = 0;
    }
    if (y + h + ODSTEP > BOK) {
      wyslij();
      nr++;
      plotno = document.createElement("canvas");
      plotno.width = plotno.height = BOK;
      c = plotno.getContext("2d")!;
      tekstura = scena.textures.addCanvas(`arkusz${nr}`, plotno)!;
      x = ODSTEP;
      y = ODSTEP;
      polka = 0;
    }
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.translate(x, y);
    c.scale(SKALA, SKALA);
    c.translate(r.kx, r.ky);
    r.maluj(c);
    c.restore();

    tekstura.add(nazwa, 0, x, y, w, h);
    atlas.set(nazwa, { tekstura: `arkusz${nr}`, kx: r.kx / r.szer, ky: r.ky / r.wys });
    x += w + ODSTEP;
    polka = Math.max(polka, h);
  }
  wyslij();
  return atlas;
}
