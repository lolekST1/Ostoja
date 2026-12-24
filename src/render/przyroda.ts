/**
 * Ostoja: drzewa, krzaki, skały i drobiazgi, które leżą między nimi.
 *
 * Las jest najczęstszą rzeczą na mapie, więc to on robi pory roku: brzozy
 * żółkną, dęby rdzewieją, a na świerkach kładzie się śnieg.
 */

import type { PoraRoku } from "../sim/typy.ts";
import type { C, Los, Pkt, Rysunek } from "./pedzel.ts";
import {
  cienOwalny, ciemniej, jasniej, kamien, kolo, kreska, losRysunku, mieszaj, przejscie, wielokat,
} from "./pedzel.ts";

export type Drzewo = "swierk" | "dab" | "brzoza";
export const DRZEWA: Drzewo[] = ["swierk", "dab", "brzoza"];
export const WARIANTOW = 3;

/** Barwy liści: cień, środek, światło. */
const LISCIE: Record<"dab" | "brzoza", Record<PoraRoku, string[][]>> = {
  dab: {
    wiosna: [["#3f7434", "#6aa640", "#b4dc66"], ["#457c38", "#78b048", "#c2e472"], ["#3c6e3a", "#62a04a", "#a8d468"]],
    lato: [["#27562c", "#47823a", "#86b64c"], ["#2c5c30", "#4c8a3c", "#92bc50"], ["#25502e", "#417a3a", "#7aac4a"]],
    jesien: [["#8a3a22", "#cc6a2a", "#f4b048"], ["#7c2e24", "#b84a2a", "#ee8a3e"], ["#8a5420", "#d0922e", "#f8d060"]],
    zima: [["#000", "#000", "#000"], ["#000", "#000", "#000"], ["#000", "#000", "#000"]],
  },
  brzoza: {
    wiosna: [["#6a9a3e", "#9ccc58", "#dcf290"], ["#70a042", "#a4d25e", "#e2f698"], ["#64943e", "#94c656", "#d4ee88"]],
    lato: [["#46783a", "#72a848", "#b2d468"], ["#4a7e3c", "#78ae4c", "#bada6c"], ["#427238", "#6aa046", "#a8cc62"]],
    jesien: [["#b07c22", "#e8b632", "#fdea80"], ["#a86e20", "#e0a42e", "#fadc6a"], ["#b88a26", "#eec23a", "#fff08c"]],
    zima: [["#000", "#000", "#000"], ["#000", "#000", "#000"], ["#000", "#000", "#000"]],
  },
};

/** Korona z listków: ciemny spód, jasny czub od strony słońca. */
function korona(c: C, los: Los, x: number, y: number, rx: number, ry: number, b: string[], drobne: number): void {
  const kepy: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const k = (i / 9) * Math.PI * 2 + los() * 0.5;
    kepy.push([x + Math.cos(k) * rx * 0.62, y + Math.sin(k) * ry * 0.6, rx * (0.4 + los() * 0.16)]);
  }
  kepy.push([x, y, rx * 0.72]);
  for (const [kx, ky, r] of kepy) kolo(c, kx + 0.6, ky + 1, r, r * 0.92, b[0]);
  for (const [kx, ky, r] of kepy) {
    const g = c.createRadialGradient(kx - r * 0.4, ky - r * 0.5, r * 0.1, kx, ky, r);
    g.addColorStop(0, b[2]);
    g.addColorStop(0.5, b[1]);
    g.addColorStop(1, `${b[0]}00`);
    c.globalAlpha = 0.75;
    kolo(c, kx, ky, r, r * 0.92, g);
    c.globalAlpha = 1;
  }
  for (let i = 0; i < rx * ry * 2.1; i++) {
    const k = los() * Math.PI * 2;
    const r = Math.sqrt(los());
    const px = x + Math.cos(k) * rx * r * 1.02;
    const py = y + Math.sin(k) * ry * r * 1.02;
    // Ile światła łapie ten listek: lewa góra jasna, prawy dół w cieniu.
    const s = 0.5 - ((px - x) / rx) * 0.32 - ((py - y) / ry) * 0.5 + (los() - 0.5) * 0.5;
    const kol = s > 0.5 ? mieszaj(b[1], b[2], Math.min(1, (s - 0.5) * 1.9)) : mieszaj(b[0], b[1], Math.max(0, s * 2));
    kolo(c, px, py, drobne * (0.7 + los() * 0.6), drobne * (0.45 + los() * 0.4), kol);
  }
}

function pien(c: C, x: number, y: number, h: number, w: number, k: string): void {
  wielokat(c, [[x - w, y + 0.6], [x + w * 1.1, y + 0.6], [x + w * 0.55, y - h], [x - w * 0.55, y - h]],
    przejscie(c, [x - w, 0], [x + w, 0], [jasniej(k, 0.3), k, ciemniej(k, 0.5)]));
}

function galezie(c: C, los: Los, x: number, y: number, dl: number, kat: number, gr: number, k: string, snieg: boolean): void {
  const x2 = x + Math.cos(kat) * dl;
  const y2 = y + Math.sin(kat) * dl;
  kreska(c, [[x, y], [x2, y2]], k, gr);
  if (snieg && gr > 0.5) kreska(c, [[x, y - gr * 0.45], [x2, y2 - gr * 0.45]], "rgba(255,255,255,.95)", gr * 0.6);
  if (dl < 3.2) return;
  const ile = los() < 0.4 ? 3 : 2;
  for (let i = 0; i < ile; i++) {
    galezie(c, los, x2, y2, dl * (0.62 + los() * 0.16), kat + (i - (ile - 1) / 2) * 0.72 + (los() - 0.5) * 0.3, gr * 0.62, k, snieg);
  }
}

const MALUJ: Record<Drzewo, (c: C, los: Los, pora: PoraRoku, w: number) => void> = {
  swierk(c, los, pora, w) {
    const h = 40 + w * 4;
    const r = 11.5 + (w % 2) * 1.6;
    const k = ["#2c5a40", "#2a5438", "#34624a"][w];
    pien(c, 0, 0, 8, 1.7, "#6a4630");
    const pieter = 7;
    for (let i = 0; i < pieter; i++) {
      const t = i / (pieter - 1);
      const y = -5 - t * (h - 12);
      const rr = r * (1 - t * 0.8);
      const ww = 9.5 - t * 2.4;
      const zab: Pkt[] = [[0, y - ww]];
      const n = 7;
      for (let j = 0; j <= n; j++) {
        const u = -1 + (2 * j) / n;
        zab.push([u * rr, y + (1 - u * u) * 2.6 + (los() - 0.5) * 0.9]);
        if (j < n) zab.push([(u + 1 / n) * rr * 0.94, y + (1 - u * u) * 1.2 - 1.3]);
      }
      const jasny = mieszaj(k, "#8fbf62", 0.16 + t * 0.3);
      wielokat(c, zab.map(([a, b]) => [a + 0.5, b + 1.3] as Pkt), "rgba(12,24,34,.38)");
      wielokat(c, zab, przejscie(c, [-rr, y - ww], [rr, y], [jasniej(jasny, 0.22), jasny, ciemniej(k, 0.4)]));
      for (let j = 0; j < rr * 2.6; j++) {
        const u = (los() - 0.5) * 1.8;
        const v = los();
        const px = u * rr * v;
        const py = y - ww * (1 - v) + 0.4;
        kreska(c, [[px, py], [px + u * 1.5, py + 1.9]], u < 0.1 ? mieszaj(jasny, "#c4dc7c", los() * 0.6) : ciemniej(k, 0.3), 0.45);
      }
      if (pora === "zima") {
        const sn: Pkt[] = [[0, y - ww - 0.5]];
        for (let j = 0; j <= 8; j++) {
          const u = -1 + (2 * j) / 8;
          sn.push([u * rr * 0.9, y - 0.4 + (1 - u * u) * (j % 2 ? -2.6 : 0.8)]);
        }
        wielokat(c, sn, przejscie(c, [-rr, y - ww], [rr, y], ["#ffffff", "#f1f6ff", "#aebfdf"]));
      } else if (pora === "wiosna") {
        for (let j = 1; j < zab.length; j += 2) kolo(c, zab[j][0], zab[j][1], 0.45, 0.4, "#8fc070");
      }
    }
  },

  dab(c, los, pora, w) {
    const y = -25 - w * 1.5;
    pien(c, 0, 0, 17, 2.3, "#70503a");
    if (pora === "zima") {
      for (const k of [-1.1, -1.75, -2.3, -0.8]) galezie(c, los, 0, -14, 9.4 + w, k + (los() - 0.5) * 0.2, 1.7, "#5e4438", true);
      return;
    }
    kreska(c, [[0, -13], [-5, -21]], "#5c402e", 1.4);
    kreska(c, [[0, -13], [5, -21]], "#4c3428", 1.4);
    korona(c, los, 0, y, 14 + (w % 2) * 1.4, 12.5 + w * 0.6, LISCIE.dab[pora][w], 1.15);
  },

  brzoza(c, los, pora, w) {
    const gx = [1.6, -1.4, 0.6][w];
    wielokat(c, [[-1.4, 0.4], [1.5, 0.4], [gx + 0.7, -30], [gx - 0.6, -30]], przejscie(c, [-1.6, 0], [1.8, 0], ["#ffffff", "#ece8e0", "#a8a2ae"]));
    for (let i = 0; i < 9; i++) {
      const y = -2 - i * 3 - los();
      const x = (gx * -y) / 30 + (los() - 0.5) * 1.2;
      kreska(c, [[x - 0.6, y], [x + 0.6, y + 0.1]], "#3a3438", 0.65);
    }
    if (pora === "zima") {
      for (const [y, k] of [[-14, -0.7], [-18, -2.4], [-22, -0.9], [-26, -2.2], [-29, -1.5]]) {
        galezie(c, los, (gx * -y) / 30, y, 6.6, k, 0.9, "#574a4c", true);
      }
      return;
    }
    const b = LISCIE.brzoza[pora][w];
    korona(c, los, gx * 0.9, -31, 8.4, 11.5, b, 0.95);
    // Zwisające witki, po których brzozę poznaje się z daleka.
    for (let i = 0; i < 16; i++) {
      const x = gx * 0.9 + (los() - 0.5) * 16;
      const y = -28 + los() * 7;
      for (let j = 0; j < 5; j++) kolo(c, x + Math.sin(j) * 0.4, y + j * 1.5, 0.72, 0.9, mieszaj(b[1], b[x < 0 ? 2 : 0], los() * 0.7));
    }
  },
};

export function rysunekDrzewa(gatunek: Drzewo, pora: PoraRoku, wariant: number): Rysunek {
  return {
    szer: 44, wys: 62, kx: 19, ky: 56,
    maluj(c) {
      cienOwalny(c, 7, 0.8, 13, 4, 0.36);
      MALUJ[gatunek](c, losRysunku(gatunek.length * 13 + wariant * 5 + 3), pora, wariant);
    },
  };
}

/** Młode drzewko: las, który gajówka dopiero odtwarza. */
export function rysunekSadzonki(pora: PoraRoku): Rysunek {
  return {
    szer: 14, wys: 18, kx: 6, ky: 15,
    maluj(c) {
      cienOwalny(c, 1.6, 0.4, 4, 1.4, 0.32);
      for (let i = 0; i < 3; i++) {
        const y = -1.5 - i * 3.2;
        const r = 4 - i;
        wielokat(c, [[-r, y], [0, y + 1], [r, y], [0, y - 5]], przejscie(c, [-r, 0], [r, 0], ["#7ab058", "#3f7a48", "#285038"]));
        if (pora === "zima") wielokat(c, [[-r * 0.7, y - 1], [r * 0.7, y - 1], [0, y - 5]], "#f4f8ff");
      }
    },
  };
}

export function rysunekPniaka(pora: PoraRoku, wariant: number): Rysunek {
  return {
    szer: 18, wys: 14, kx: 8, ky: 10,
    maluj(c) {
      const los = losRysunku(40 + wariant);
      const r = 3.4 + wariant * 0.5;
      cienOwalny(c, 1.8, 0.8, r * 1.5, 1.9, 0.36);
      wielokat(c, [[-r * 1.2, 1], [r * 1.2, 1], [r, -4], [-r, -4]], przejscie(c, [-r, 0], [r, 0], ["#9a7048", "#70492e", "#46302a"]));
      kolo(c, 0, 0.7, r * 1.2, 1.5, "#523729");
      kolo(c, 0, -4, r, r * 0.5, pora === "zima" ? "#f6f9ff" : "#dfb67e");
      if (pora !== "zima") {
        for (const s of [0.7, 0.42]) {
          c.beginPath();
          c.ellipse(0, -4, r * s, r * 0.5 * s, 0, 0, Math.PI * 2);
          c.strokeStyle = "#a87a4a";
          c.lineWidth = 0.4;
          c.stroke();
        }
        for (let i = 0; i < 5; i++) kreska(c, [[r + los() * 2, 1.4], [r + los() * 3, -1.6 - los() * 2]], "#7aa84c", 0.5);
      }
    },
  };
}

export function rysunekSkaly(pora: PoraRoku, wariant: number): Rysunek {
  return {
    szer: 46, wys: 46, kx: 21, ky: 36,
    maluj(c) {
      const los = losRysunku(70 + wariant * 3);
      cienOwalny(c, 5, 3, 18, 5.4, 0.4);
      // Skała w płaskich ściankach: jasna od słońca, granatowa w cieniu.
      const garb = (x: number, y: number, w: number, h: number): void => {
        const s: Pkt = [x + (los() - 0.5) * w * 0.3, y - h];
        const l: Pkt = [x - w, y];
        const p: Pkt = [x + w, y + 0.6];
        const lg: Pkt = [x - w * 0.62, y - h * 0.62];
        const pg: Pkt = [x + w * 0.66, y - h * 0.56];
        const d: Pkt = [x + w * 0.08, y + 2.2];
        const m: Pkt = [x + w * 0.04, y - h * 0.44];
        wielokat(c, [l, lg, m, d], "#8f8e96");
        wielokat(c, [lg, s, m], "#c9c5bd");
        wielokat(c, [s, pg, m], "#a3a0a4");
        wielokat(c, [m, pg, p, d], "#646678");
        kreska(c, [lg, s, pg], "rgba(255,250,232,.55)", 0.6);
        kreska(c, [m, d], "rgba(40,38,60,.35)", 0.5);
        for (let i = 0; i < 6; i++) {
          const px = x + (los() - 0.5) * w * 1.1;
          const py = y - los() * h * 0.6;
          kreska(c, [[px, py], [px + 2 + los() * 2, py + los() * 2 - 1]], "rgba(48,46,68,.28)", 0.4);
        }
        if (pora === "zima") wielokat(c, [lg, s, pg, [x + w * 0.3, y - h * 0.62], [x, y - h * 0.5], [x - w * 0.3, y - h * 0.66]], "#f7faff");
        else for (let i = 0; i < 9; i++) kolo(c, x - w * 0.6 + los() * w * 0.8, y - los() * h * 0.3, 1.1, 0.6, mieszaj("#7f9648", "#a8b45c", los()));
      };
      if (wariant !== 1) garb(-7, -4, 9, 17 + los() * 5);
      garb(5, -1, 11, (wariant === 1 ? 26 : 19) + los() * 5);
      garb(-5, 3, 7.6, 9 + los() * 3);
      kamien(c, los, 14, 4, 3.2, 2.3, "#8c8a92");
    },
  };
}

/** Bryła gliny na złożu. Im pełniejsze złoże, tym więcej brył. */
export function rysunekGliny(pora: PoraRoku, wariant: number): Rysunek {
  return {
    szer: 34, wys: 22, kx: 16, ky: 15,
    maluj(c) {
      const los = losRysunku(90 + wariant);
      for (const [x, y, r] of [[-6, -1, 5.4], [6, 1, 6.4], [0, 3, 4.4]].slice(0, wariant + 1)) {
        cienOwalny(c, x + 2, y + 1.6, r * 1.15, r * 0.4, 0.34);
        wielokat(c, [[x - r, y + 1.6], [x - r * 0.62, y - r * 0.5], [x - r * 0.1, y - r * 0.86], [x + r * 0.62, y - r * 0.56], [x + r, y + 1.6], [x, y + 2.8]],
          przejscie(c, [x - r, y - r], [x + r * 0.7, y + 2], ["#f2b288", "#c87a4c", "#83462f"]));
        for (let i = 0; i < 4; i++) kreska(c, [[x - r * 0.5 + los() * r, y - r * 0.3], [x - r * 0.3 + los() * r, y + 1]], "rgba(100,46,30,.35)", 0.5);
        if (pora === "zima") kolo(c, x - r * 0.1, y - r * 0.6, r * 0.5, r * 0.24, "#f6f9ff");
      }
    },
  };
}

export const DROBIAZGI = ["trawa", "kwiaty", "krzak", "jagody", "paproc", "grzyby", "kamyki", "trzcina", "grazele"] as const;
export type Drobiazg = (typeof DROBIAZGI)[number];

/** Zimą większość drobiazgów śpi pod śniegiem i scena ich nie stawia. */
export const ZIMUJE: Drobiazg[] = ["krzak", "kamyki", "trzcina", "trawa"];

export function rysunekDrobiazgu(co: Drobiazg, pora: PoraRoku): Rysunek {
  const zielen = { wiosna: ["#5c9a3c", "#a6d85c"], lato: ["#4a8238", "#94bc4c"], jesien: ["#94823a", "#d0a848"], zima: ["#a89a78", "#d8ccaa"] }[pora];
  return {
    szer: 26, wys: 24, kx: 13, ky: 19,
    maluj(c) {
      const los = losRysunku(co.length * 17 + 4);
      const zdzbla = (n: number, r: number, h: number): void => {
        for (let i = 0; i < n; i++) {
          const x = (los() - 0.5) * r * 2;
          kreska(c, [[x * 0.6, 0.6], [x, -h * 0.55], [x * 1.4 + los(), -h * (0.7 + los() * 0.4)]], mieszaj(zielen[0], zielen[1], los()), 0.6);
        }
      };
      switch (co) {
        case "trawa":
          zdzbla(13, 4.4, 7);
          break;
        case "kwiaty": {
          zdzbla(8, 5, 5);
          const b = pora === "jesien" ? ["#b07ad0", "#e8c050"] : pora === "lato" ? ["#e04a3a", "#5a78e0", "#fff6da"] : ["#fff6da", "#f6d850", "#e88ab4"];
          for (let i = 0; i < 9; i++) {
            const x = (los() - 0.5) * 14;
            const y = -2 - los() * 6;
            const k = b[i % b.length];
            for (let j = 0; j < 5; j++) kolo(c, x + Math.cos(j * 1.257) * 0.95, y + Math.sin(j * 1.257) * 0.8, 0.75, 0.65, k);
            kolo(c, x, y, 0.5, 0.45, k === "#f6d850" ? "#c87a28" : "#ffd84a");
          }
          break;
        }
        case "krzak":
        case "jagody": {
          cienOwalny(c, 2, 0.6, 9, 2.6, 0.34);
          if (pora === "zima") {
            for (let i = 0; i < 9; i++) galezie(c, los, (i - 4) * 0.8, 0, 4.4, -1.57 + (i - 4) * 0.19, 0.7, "#6a5248", false);
            kolo(c, 0, -5, 5.4, 1.9, "rgba(250,252,255,.92)");
            break;
          }
          korona(c, los, 0, -5, 8.4, 5.8, LISCIE.dab[pora][co === "krzak" ? 2 : 0], 1);
          if (co === "jagody") {
            for (let i = 0; i < 13; i++) {
              const x = (los() - 0.5) * 13;
              const y = -5 + (los() - 0.5) * 7;
              kolo(c, x, y, 1.1, 1.1, "#3d3a86");
              kolo(c, x - 0.3, y - 0.35, 0.36, 0.36, "#b4b8f0");
            }
          }
          break;
        }
        case "paproc":
          for (let i = 0; i < 7; i++) {
            const k = -2.75 + i * 0.4;
            for (let t = 0.14; t < 1; t += 0.12) {
              const x = Math.cos(k) * 9 * t;
              const y = Math.sin(k) * 8 * t + t * t * 3;
              const l = (1 - t) * 2.6 + 0.4;
              kreska(c, [[x - Math.sin(k) * l, y + Math.cos(k) * l], [x, y], [x + Math.sin(k) * l, y - Math.cos(k) * l]], mieszaj(zielen[0], zielen[1], t), 0.7);
            }
          }
          break;
        case "grzyby":
          for (const [x, y, r] of [[-3.6, 0, 2.7], [2, -1, 3.3], [5.4, 1, 2]]) {
            cienOwalny(c, x + 0.8, y + 0.5, r, 0.8, 0.3);
            wielokat(c, [[x - 0.9, y + 0.5], [x + 0.9, y + 0.5], [x + 0.7, y - r], [x - 0.7, y - r]], "#f4e8d0");
            c.beginPath();
            c.ellipse(x, y - r, r, r * 0.86, 0, Math.PI, 0);
            c.closePath();
            c.fillStyle = przejscie(c, [x - r, y - r * 2], [x + r, y - r], ["#d89a5c", "#9a5a30", "#603420"]);
            c.fill();
          }
          break;
        case "kamyki":
          cienOwalny(c, 1, 1, 8, 1.8, 0.28);
          kamien(c, los, -3.4, -0.6, 3.6, 2.6);
          kamien(c, los, 3, 0.2, 2.8, 2, "#a8a094");
          kamien(c, los, 6.4, 1.2, 1.5, 1.1);
          if (pora === "zima") kolo(c, -3.6, -2, 2.6, 1, "#f8fbff");
          break;
        case "trzcina":
          for (let i = 0; i < 12; i++) {
            const x = (los() - 0.5) * 13;
            const h = 9 + los() * 7;
            const g = (los() - 0.4) * 2.4;
            kreska(c, [[x, 1], [x + g, -h]], mieszaj(pora === "zima" ? "#a08a5c" : "#5a8a44", "#c8b464", los() * 0.6), 0.7);
            if (i % 3 === 0) kreska(c, [[x + g, -h], [x + g * 1.15, -h + 3.2]], "#6a4024", 1.6);
          }
          break;
        case "grazele":
          for (const [x, y, r] of [[-4, 0, 4], [4.4, -2, 3.2], [3, 2.6, 2.6]]) {
            c.beginPath();
            c.moveTo(x, y);
            c.ellipse(x, y, r, r * 0.6, 0, 0.35, Math.PI * 2 - 0.1);
            c.closePath();
            c.fillStyle = przejscie(c, [x - r, y - r], [x + r, y + r], [zielen[1], zielen[0]]);
            c.fill();
          }
          if (pora === "lato" || pora === "wiosna") {
            for (let i = 0; i < 7; i++) kolo(c, -4 + Math.cos(i * 0.9) * 1.5, -1.4 + Math.sin(i * 0.9), 1, 0.7, i % 2 ? "#fff" : "#fbd4e4");
            kolo(c, -4, -1.6, 0.8, 0.6, "#ffd84a");
          }
          break;
      }
    },
  };
}
