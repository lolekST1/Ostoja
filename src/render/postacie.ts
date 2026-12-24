/**
 * Ostoja: osadnicy. Po stroju i narzędziu w ręku ma być widać z lotu ptaka,
 * czym się ktoś zajmuje i kto stoi bez przydziału.
 */

import type { Mieszkaniec, TypBudynku } from "../sim/typy.ts";
import type { Pkt, Rysunek } from "./pedzel.ts";
import { cienOwalny, ciemniej, jasniej, kolo, kreska, przejscie, wielokat } from "./pedzel.ts";

export const ROLE = ["wolny", "budowa", "las", "zbiory", "pole", "warsztat"] as const;
export type Rola = (typeof ROLE)[number];
/** 0 stoi, 1 i 2 to dwa kroki. */
export const KLATEK = 3;

export const ROLA_W: Partial<Record<TypBudynku, Rola>> = {
  lesniczowka: "las",
  tartak: "las",
  gajowka: "pole",
  zbieracze: "zbiory",
  pole: "pole",
};

const STROJ: Record<Rola, string> = {
  wolny: "#e6dcc4",
  budowa: "#d0623a",
  las: "#4e7c44",
  zbiory: "#8a5aa0",
  pole: "#d8a73c",
  warsztat: "#3f7ca0",
};

/** Imiona kobiet w osadzie kończą się na „a”, męskie nigdy. */
export const czyKobieta = (m: Mieszkaniec): boolean => m.imie.endsWith("a");

export function rysunekPostaci(kobieta: boolean, rola: Rola, klatka: number): Rysunek {
  return {
    szer: 24, wys: 30, kx: 11, ky: 26,
    maluj(c) {
      const stroj = STROJ[rola];
      const krok = [0, 1, -1][klatka];
      const gora = klatka === 0 ? 0 : -0.7;
      cienOwalny(c, 2, 0.4, 6.4, 2, 0.42);

      // Nogi w butach.
      const noga = (dx: number, k: number): void => {
        kreska(c, [[dx, -6], [dx + k * 2, -0.8]], kobieta ? "#8a6a50" : "#5c4636", 2);
        kreska(c, [[dx + k * 2 - 0.3, -0.5], [dx + k * 2 + 1.2, -0.4]], "#3c2820", 1.9);
      };
      noga(-1.6, krok);
      noga(1.6, -krok);

      c.save();
      c.translate(0, gora);
      const grad = przejscie(c, [-5, 0], [5, 0], [jasniej(stroj, 0.32), stroj, ciemniej(stroj, 0.38)]);
      // Ręka z tyłu.
      kreska(c, [[3, -13], [4.8 - krok * 1.6, -8.4]], ciemniej(stroj, 0.4), 2.2);

      if (kobieta) {
        wielokat(c, [[-3, -14.4], [3, -14.4], [5.2, -2.6], [-5.2, -2.6]], grad);
        wielokat(c, [[-1.7, -9.4], [1.7, -9.4], [2.7, -3], [-2.7, -3]], "rgba(255,250,236,.88)");
        kreska(c, [[-5, -3.3], [5, -3.3]], "#b8362c", 1);
        for (let x = -4; x <= 4; x += 2) kolo(c, x, -3.3, 0.35, 0.35, "#ffe6a4");
      } else {
        wielokat(c, [[-3.7, -14.4], [3.7, -14.4], [4.3, -5], [-4.3, -5]], grad);
        kreska(c, [[-4, -5.4], [4, -5.4]], ciemniej(stroj, 0.42), 0.7);
        kreska(c, [[0, -14], [0, -11]], "#b8362c", 0.8);
      }
      kreska(c, [[-3.4, -9.4], [3.4, -9.4]], "#6a4426", 1.3);
      kolo(c, 0.2, -9.4, 0.8, 0.7, "#e8c060");

      // Głowa, włosy i nakrycie.
      kolo(c, 0, -18, 3.9, 4.1, przejscie(c, [-4, -21], [4, -15], ["#ffe4c6", "#f0bd94", "#c98a68"]));
      const wlosy = kobieta ? "#a8642e" : "#6c4228";
      if (kobieta) {
        c.beginPath();
        c.ellipse(0, -18.9, 4.5, 4.2, 0, Math.PI * 0.94, Math.PI * 0.06);
        c.closePath();
        c.fillStyle = przejscie(c, [-4, -23], [4, -17], [jasniej(wlosy, 0.3), wlosy, ciemniej(wlosy, 0.35)]);
        c.fill();
        kreska(c, [[3.6, -18.4], [4.6, -14.6], [4, -11.4]], wlosy, 1.7);
        kolo(c, 4, -11, 0.9, 0.9, "#c83a34");
        // Wianek.
        for (let i = 0; i < 7; i++) {
          const x = -3.9 + i * 1.3;
          kolo(c, x, -20.4 - Math.sin((i / 6) * Math.PI) * 1.2, 0.95, 0.85, ["#7eb04c", "#f0d452", "#e8607a"][i % 3]);
        }
      } else {
        c.beginPath();
        c.ellipse(0, -19, 4.3, 3.9, 0, Math.PI, 0);
        c.closePath();
        c.fillStyle = przejscie(c, [-4, -23], [4, -18], [jasniej(wlosy, 0.28), wlosy, ciemniej(wlosy, 0.35)]);
        c.fill();
        // Broda i zarost.
        c.beginPath();
        c.ellipse(0.2, -15.9, 3, 2.3, 0, 0, Math.PI);
        c.closePath();
        c.fillStyle = wlosy;
        c.fill();
        if (rola === "pole" || rola === "zbiory") {
          kolo(c, 0, -20.4, 6.2, 1.7, "#c89a44");
          kolo(c, 0, -21.6, 3.5, 2.3, przejscie(c, [-3, -23], [3, -20], ["#f6d888", "#c89a44"]));
          kreska(c, [[-3.3, -20.9], [3.3, -20.9]], "#a83a30", 0.7);
        } else if (rola !== "wolny") {
          wielokat(c, [[-4.4, -19.6], [4.4, -19.6], [2.8, -23.6], [-2.6, -23.8]], przejscie(c, [-4, 0], [4, 0], [jasniej(stroj, 0.2), ciemniej(stroj, 0.3)]));
          kreska(c, [[-4.4, -19.7], [4.4, -19.7]], "#e8dcc4", 1.2);
        }
      }
      for (const x of [-1.2, 1.7]) kolo(c, x, -17.8, 0.5, 0.65, "#2a1c20");
      for (const x of [-2.4, 2.7]) kolo(c, x, -16.6, 0.8, 0.5, "rgba(230,110,90,.4)");

      // Ręka z przodu i to, co w niej trzyma.
      const reka: Pkt = [-4.8 + krok * 1.6, -8.2];
      if (rola === "las") {
        kreska(c, [[reka[0] + 1, -5], [reka[0] - 2, -17]], "#8a5c34", 1.1);
        wielokat(c, [[reka[0] - 1.4, -17.4], [reka[0] - 6, -18.4], [reka[0] - 5.6, -13.8], [reka[0] - 1, -15]], przejscie(c, [reka[0] - 6, -18], [reka[0], -14], ["#f4f7fa", "#7f8a98"]));
      } else if (rola === "budowa") {
        kreska(c, [[reka[0] + 0.6, -6], [reka[0] - 1.4, -14.6]], "#8a5c34", 1.1);
        wielokat(c, [[reka[0] - 4.4, -16.8], [reka[0] + 1.4, -17.6], [reka[0] + 1.6, -14.8], [reka[0] - 4, -14]], przejscie(c, [0, -17], [0, -14], ["#c8ced6", "#6a7280"]));
      } else if (rola === "pole") {
        kreska(c, [[reka[0] + 1, -2], [reka[0] - 1.6, -20]], "#8a5c34", 1.1);
        for (const d of [-2, 0, 2]) kreska(c, [[reka[0] - 1.6 + d, -19.6], [reka[0] - 1.9 + d, -23]], "#707a86", 0.7);
        kreska(c, [[reka[0] - 3.8, -19.6], [reka[0] + 0.6, -19.8]], "#707a86", 0.8);
      } else if (rola === "zbiory") {
        wielokat(c, [[reka[0] - 3, -7], [reka[0] + 2.6, -7], [reka[0] + 1.8, -3], [reka[0] - 2.2, -3]], przejscie(c, [reka[0] - 3, 0], [reka[0] + 3, 0], ["#dcae68", "#7e5028"]));
        for (let i = 0; i < 5; i++) kolo(c, reka[0] - 2.2 + i * 1.05, -7.3 - (i % 2) * 0.6, 0.8, 0.8, i % 2 ? "#c83a34" : "#3d3a86");
      } else if (rola === "warsztat") {
        wielokat(c, [[-2.6, -12.6], [2.6, -12.6], [3.4, -4.4], [-3.4, -4.4]], "rgba(240,226,196,.92)");
        kreska(c, [[-2.4, -12.6], [-1, -14.2]], "#c8b48c", 0.6);
        kreska(c, [[2.4, -12.6], [1, -14.2]], "#c8b48c", 0.6);
      }
      kreska(c, [[-3, -13], reka], jasniej(stroj, 0.12), 2.2);
      kolo(c, reka[0], reka[1], 1.15, 1.15, "#f0bd94");
      c.restore();
    },
  };
}
