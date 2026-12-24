/**
 * Ostoja: rysunki trzynastu budynków, każdy z drewna, słomy i gliny.
 *
 * Punkt (0, 0) to lewy górny róg zajętych kafelków. Bryła wystaje ponad nie
 * dachem i na prawo cieniem, dlatego każdy rysunek ma własny margines.
 */

import type { PoraRoku, TypBudynku } from "../sim/typy.ts";
import type { C, Los, Pkt, Rysunek } from "./pedzel.ts";
import {
  bale, beczka, cien, cienOwalny, ciemniej, dachKalenicowy, dachSzczytowy, deski, drzwi, jasniej, kamien,
  kolo, komin, koszyk, kreska, kwiatki, losRysunku, mieszaj, ognisko, okno, plot, podmurowka, polac,
  przejscie, stertaBali, wielokat, worek, zaspa,
} from "./pedzel.ts";

type Maluj = (c: C, los: Los, snieg: boolean, wariant: number, pora: PoraRoku) => void;

const K = 32;
const GORA = 34;
const LEWO = 8;
const PRAWO = 16;
const DOL = 8;

/** Skąd leci dym, względem lewego górnego rogu budynku. */
export const KOMINY: Partial<Record<TypBudynku, Pkt>> = {
  chata: [45, -13],
  piekarnia: [50, 5],
  cegielnia: [22, -20],
  lesniczowka: [48, -9],
};
/** Oś skrzydeł młyna. */
export const OS_MLYNA: Pkt = [32, 1];

/** Zwykła chata: zrąb, okap, dach kalenicą do widza. */
function chata(c: C, los: Los, snieg: boolean, w: number): void {
  cien(c, [[6, 40], [58, 38], [74, 50], [66, 63], [12, 63]], 4, 0.42);
  podmurowka(c, los, 8, 58.5, 48);
  bale(c, los, 9, 36, 46, 22);
  const lewe = w % 2 === 0;
  drzwi(c, los, lewe ? 36 : 17, 42.5, 9.5, 15.8, ["#7a4a28", "#5c6a4a", "#7c3f34"][w % 3]);
  okno(c, lewe ? 17 : 38, 43.5, 9, 6.5);
  komin(c, los, 42, -10, 20);
  dachKalenicowy(c, los, 2, 4, 60, 33, w === 1 ? "mech" : "strzecha", snieg);
  if (snieg) {
    zaspa(c, los, 4, 60.5, 30);
    kolo(c, 45, -12.2, 4, 1.2, "#fff");
  } else if (w === 0) {
    beczka(c, 50, 52.5);
    kwiatki(c, los, 12, 61.5, 20, 12);
  } else if (w === 1) {
    stertaBali(c, los, 44, 61.5, 4, 1.9);
  } else {
    koszyk(c, los, 5, 56, 8, ["#c9362f", "#e25a3a"]);
    kwiatki(c, los, 34, 61.5, 22, 12);
  }
}

const MALUJ: Record<TypBudynku, Maluj> = {
  chata: (c, los, snieg, w) => chata(c, los, snieg, w),

  magazyn(c, los, snieg) {
    cien(c, [[8, 60], [90, 54], [110, 76], [98, 94], [12, 94]], 5, 0.44);
    // Spichlerz stoi na słupach, żeby myszy nie miały jak wejść.
    c.fillStyle = "#33221c";
    c.fillRect(12, 80, 72, 11);
    for (let i = 0; i < 6; i++) kamien(c, los, 15 + i * 13.2, 90, 4.4, 3.2);
    bale(c, los, 11, 54, 74, 27, "#8e6238");
    drzwi(c, los, 36, 57, 24, 24, "#7a4c28");
    kreska(c, [[48, 57], [48, 81]], "#2c1a12", 1);
    kreska(c, [[37, 79], [47, 59]], "#a87644", 1.2);
    kreska(c, [[59, 79], [49, 59]], "#a87644", 1.2);
    wielokat(c, [[34, 81], [62, 81], [66, 92], [30, 92]], przejscie(c, [0, 81], [0, 92], ["#b98a56", "#7d5634"]));
    for (let i = 0; i < 4; i++) kreska(c, [[33 - i, 83.4 + i * 2.6], [63 + i, 83.4 + i * 2.6]], "#5a3a22", 0.7);
    okno(c, 19, 62, 8, 6);
    okno(c, 69, 62, 8, 6);
    dachKalenicowy(c, los, 2, 4, 92, 51, "gont", snieg, 0.1);
    // Lukarna, przez którą wciąga się worki.
    dachSzczytowy(c, los, 48, 41, 12, 12, 9, "gont", snieg);
    c.fillStyle = "#2a1a16";
    c.fillRect(44.5, 35.4, 7, 6);
    worek(c, 74, 88, 4.6);
    worek(c, 81, 90, 4, "#bfa06c");
    beczka(c, 13, 82, 8, 10);
    beczka(c, 21.5, 84.5, 7, 8.5);
    if (snieg) zaspa(c, los, 6, 95, 26);
  },

  kapliczka(c, los, snieg) {
    cienOwalny(c, 21, 28.5, 13, 4, 0.42);
    for (let i = 0; i < 7; i++) kamien(c, los, 5 + i * 3.7, 28 + Math.sin(i) * 0.8, 2.5, 1.9);
    wielokat(c, [[11, 27], [21, 27], [20, 8], [12, 8]], przejscie(c, [11, 0], [21, 0], ["#c08a52", "#8a5c34", "#553620"]));
    for (const y of [23, 20.5]) kreska(c, [[11.4, y], [20.6, y]], "#4a2c1a", 0.8);
    // Szafka z miską dla domowika i światłem, które nie gaśnie.
    c.fillStyle = "#4a2c1a";
    c.fillRect(6, -1, 20, 15.5);
    c.fillStyle = przejscie(c, [16, 0], [16, 13], ["#ffcf70", "#e8913a", "#8a4a2a"]);
    c.fillRect(8, 1, 16, 11.5);
    kolo(c, 16, 6, 5, 5, "rgba(255,246,190,.55)");
    kolo(c, 16, 10.6, 4.6, 1.8, "#6b3e24");
    kolo(c, 16, 10.1, 3.6, 1.1, "#f3e3bc");
    kreska(c, [[11.4, 11], [11.4, 7.4]], "#fff3d6", 1.3);
    kolo(c, 11.4, 6.2, 0.9, 1.5, "#fff6b8");
    kreska(c, [[5, 14.4], [27, 14.4]], "#b98652", 1.7);
    dachSzczytowy(c, los, 16, 1, 15, 15, 4, "gont", snieg, "#a87848");
    kolo(c, 16, -5.5, 2.4, 2.4, "#e8b84a");
    kolo(c, 16, -5.5, 1.2, 1.2, "#a8662c");
    if (snieg) zaspa(c, los, 3, 31, 24);
    else kwiatki(c, los, 3, 31.5, 26, 16);
  },

  lesniczowka(c, los, snieg) {
    cien(c, [[6, 42], [58, 40], [74, 52], [64, 63], [12, 63]], 4, 0.42);
    podmurowka(c, los, 12, 58.5, 40);
    bale(c, los, 13, 38, 38, 20, "#85592f");
    drzwi(c, los, 27, 43, 9.5, 15.3, "#4c5c3a");
    okno(c, 40, 45, 7.5, 6);
    komin(c, los, 45, -6, 22);
    dachSzczytowy(c, los, 32, 39, 27, 25, 16, "gont", snieg, "#9a6c40");
    // Poroże nad drzwiami.
    for (const s of [-1, 1]) {
      kreska(c, [[32, 34], [32 + s * 4, 31.5], [32 + s * 6, 27.5]], "#f0e2c0", 1.1);
      kreska(c, [[32 + s * 4, 31.5], [32 + s * 3.6, 28.4]], "#f0e2c0", 0.9);
    }
    kolo(c, 32, 34.6, 1.8, 2.2, "#7a5030");
    stertaBali(c, los, -2, 61, 5, 2.3);
    // Pieniek z wbitą siekierą.
    cienOwalny(c, 56, 61, 6, 2);
    kolo(c, 55, 59.4, 4.6, 2.6, "#5a3a22");
    c.fillStyle = "#7a5030";
    c.fillRect(50.4, 56, 9.2, 3.4);
    kolo(c, 55, 56, 4.6, 2.2, "#dcb47c");
    kolo(c, 55, 56, 2.4, 1.1, "#b98a56");
    kreska(c, [[55, 55.5], [61, 48]], "#8a5c34", 1.3);
    wielokat(c, [[53.2, 53.6], [56.8, 52.2], [57.6, 56], [54, 56.8]], przejscie(c, [53, 52], [58, 57], ["#eef2f6", "#7f8894"]));
    if (snieg) zaspa(c, los, 14, 61, 26);
  },

  gajowka(c, los, snieg) {
    cien(c, [[6, 40], [50, 38], [66, 50], [56, 62], [12, 62]], 4, 0.4);
    podmurowka(c, los, 6, 55.5, 36);
    bale(c, los, 7, 36, 33, 19.5, "#94683c");
    drzwi(c, los, 12, 40.5, 9, 15, "#5a7040");
    okno(c, 27, 42.5, 8, 6);
    dachKalenicowy(c, los, 0, 8, 48, 29, "mech", snieg);
    // Szkółka: rządki siewek za płotem.
    wielokat(c, [[43, 44], [63, 44], [64, 62], [42, 62]], przejscie(c, [0, 44], [0, 62], ["#6d4a30", "#54362a"]));
    for (let r = 0; r < 3; r++) {
      kreska(c, [[43, 48.6 + r * 5.4], [63, 48.6 + r * 5.4]], "#3f2822", 0.9);
      for (let i = 0; i < 4; i++) {
        const x = 45.4 + i * 5;
        const y = 48 + r * 5.4;
        if (snieg) kolo(c, x, y, 1.9, 1.1, "#f4f8ff");
        else {
          wielokat(c, [[x - 1.9, y], [x + 1.9, y], [x, y - 5]], "#3f7a3a");
          wielokat(c, [[x - 1.9, y], [x - 0.2, y], [x, y - 5]], "#7ab35a");
        }
      }
    }
    plot(c, los, 42, 64, 63.5, snieg);
    if (!snieg) kwiatki(c, los, 4, 60, 30, 10);
    else zaspa(c, los, 2, 59.5, 34);
  },

  zbieracze(c, los, snieg) {
    cien(c, [[8, 40], [54, 38], [70, 50], [58, 60], [12, 60]], 4, 0.38);
    // Szałas otwarty od przodu, a w nim zioła i grzyby suszą się na sznurkach.
    c.fillStyle = "#2e2019";
    c.fillRect(11, 32, 42, 25);
    c.fillStyle = przejscie(c, [0, 34], [0, 58], ["rgba(120,76,40,0)", "rgba(150,98,54,.55)"]);
    c.fillRect(11, 32, 42, 25);
    for (const x of [11, 31.5, 52]) {
      kreska(c, [[x, 58], [x, 32]], "#5c3d22", 2.8);
      kreska(c, [[x - 0.6, 58], [x - 0.6, 33]], "#b98a56", 0.8);
    }
    for (let i = 0; i < 7; i++) {
      const x = 15 + i * 5.6;
      kreska(c, [[x, 36], [x, 40]], "#c9b083", 0.4);
      const k = ["#7f9a48", "#b0552f", "#8a7cc0", "#c79a3a"][i % 4];
      wielokat(c, [[x - 1.6, 44.5], [x + 1.6, 44.5], [x, 38.6]], k);
      kolo(c, x - 0.4, 43, 0.8, 1, jasniej(k, 0.4));
    }
    dachKalenicowy(c, los, 4, 9, 56, 26, "mech", snieg, 0.06);
    koszyk(c, los, 6, 54, 11, ["#3c4a94", "#54305e", "#2f3a78"]);
    koszyk(c, los, 19, 56, 11, ["#c9362f", "#e2503a"]);
    koszyk(c, los, 33, 54.5, 11, ["#b9793f", "#d8a468"]);
    koszyk(c, los, 46, 56, 11, ["#e8c04a", "#c9362f"]);
    if (snieg) zaspa(c, los, 2, 62, 18);
  },

  tartak(c, los, snieg) {
    cien(c, [[6, 42], [88, 38], [108, 52], [94, 63], [10, 63]], 4, 0.4);
    c.fillStyle = "#38271e";
    c.fillRect(8, 30, 60, 26);
    c.fillStyle = przejscie(c, [0, 34], [0, 58], ["rgba(120,76,40,0)", "rgba(196,144,84,.5)"]);
    c.fillRect(8, 30, 60, 26);
    for (const x of [9, 38, 67]) {
      kreska(c, [[x, 58], [x, 30]], "#5c3d22", 3.2);
      kreska(c, [[x - 0.7, 58], [x - 0.7, 31]], "#b98a56", 0.9);
    }
    // Trociny pod kozłem.
    for (let i = 0; i < 60; i++) kolo(c, 14 + los() * 50, 57 + los() * 5, 0.9, 0.5, mieszaj("#e8c88a", "#c79a58", los()));
    for (const x of [18, 54]) {
      kreska(c, [[x - 4, 59], [x + 3, 48]], "#6d4728", 1.7);
      kreska(c, [[x + 4, 59], [x - 3, 48]], "#8a5c34", 1.7);
    }
    c.beginPath();
    c.roundRect(10, 44.5, 54, 7, 3.5);
    c.fillStyle = przejscie(c, [0, 44], [0, 52], ["#c99662", "#946238", "#573822"]);
    c.fill();
    kolo(c, 62.5, 48, 2.2, 3.4, "#e6c088");
    kolo(c, 62.5, 48, 1, 1.7, "#b98a56");
    // Piła w połowie kłody.
    wielokat(c, [[33, 34], [43, 34], [41, 55], [35, 55]], przejscie(c, [33, 0], [43, 0], ["#f2f5f8", "#a3acb8"]));
    for (let y = 36; y < 55; y += 2) wielokat(c, [[41.6, y], [44, y + 1], [41.6, y + 2]], "#8f98a6");
    kreska(c, [[31, 33], [45, 33]], "#8a5c34", 2.2);
    dachKalenicowy(c, los, 1, 4, 74, 30, "gont", snieg, 0.07);
    // Deski pod gołym niebem.
    cienOwalny(c, 85, 60, 12, 3);
    for (let i = 0; i < 6; i++) {
      const y = 57 - i * 3;
      const k = mieszaj("#e2b878", "#c08a52", los());
      wielokat(c, [[74 + (i % 2), y], [94, y - 1], [94, y + 1.6], [74 + (i % 2), y + 2.6]], k);
      wielokat(c, [[74 + (i % 2), y], [94, y - 1], [92, y - 3], [76, y - 2]], jasniej(k, 0.3));
      kreska(c, [[74 + (i % 2), y + 2.6], [94, y + 1.6]], ciemniej(k, 0.5), 0.5);
    }
    if (snieg) {
      wielokat(c, [[75, 39.4], [94, 38], [92, 36], [77, 37]], "#f4f8ff");
      zaspa(c, los, 2, 62, 26);
    } else stertaBali(c, los, 71, 36, 5, 2.2);
  },

  glinianka(c, los, snieg) {
    cienOwalny(c, 34, 42, 31, 21, 0.25);
    // Wyrobisko schodzi stopniami, każdy ciemniejszy i mokrzejszy.
    const stopnie: [number, number, number, string][] = [
      [30, 39, 28, "#d08a58"], [30, 41, 23, "#b56a40"], [30, 43, 17.5, "#94502f"], [30, 45, 12, "#73402c"],
    ];
    for (const [x, y, r, k] of stopnie) {
      c.beginPath();
      for (let i = 0; i <= 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const rr = r * (0.95 + Math.sin(a * 3 + r) * 0.04 + Math.sin(a * 7) * 0.02);
        c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.66);
      }
      c.closePath();
      c.fillStyle = przejscie(c, [x, y - r * 0.66], [x, y + r * 0.66], [ciemniej(k, 0.32), k, jasniej(k, 0.22)]);
      c.fill();
    }
    kolo(c, 31, 46.5, 8, 3.6, snieg ? "#cfe0f0" : "#7f9aa8");
    kolo(c, 28.6, 45.6, 3.4, 1, "rgba(255,255,255,.6)");
    kreska(c, [[14, 32], [22, 48]], "#c08a52", 1.3);
    kreska(c, [[18, 30.6], [26, 46.6]], "#8a5c34", 1.3);
    for (let i = 0; i < 6; i++) kreska(c, [[15 + i * 1.4, 34 + i * 2.7], [18.8 + i * 1.4, 32.7 + i * 2.7]], "#a87644", 0.9);
    // Żuraw z wiadrem.
    kreska(c, [[52, 48], [52, 12]], "#5c3d22", 3);
    kreska(c, [[51.2, 48], [51.2, 13]], "#b98a56", 0.9);
    kreska(c, [[60, 20], [30, 8]], "#6d4728", 2.2);
    kreska(c, [[60, 19.4], [30, 7.4]], "#c08a52", 0.7);
    kamien(c, los, 60, 22, 3.6, 3);
    kreska(c, [[31, 8.6], [31, 28]], "#e0cfa0", 0.5);
    wielokat(c, [[28, 28], [34, 28], [33, 34], [29, 34]], przejscie(c, [28, 0], [34, 0], ["#c08a52", "#5c3d22"]));
    kolo(c, 31, 28, 3, 1, "#b56a40");
    // Urobek i taczka.
    for (const [x, y, r] of [[52, 58, 8], [59, 60, 5], [45, 60, 5]]) {
      cienOwalny(c, x + 2, y + 2, r, r * 0.36, 0.35);
      wielokat(c, [[x - r, y + 2], [x - r * 0.4, y - r * 0.62], [x + r * 0.35, y - r * 0.68], [x + r, y + 2]],
        przejscie(c, [x - r, y - r], [x + r, y], ["#eaa472", "#bd7244", "#7d452e"]));
      if (snieg) kolo(c, x, y - r * 0.42, r * 0.6, r * 0.25, "#f4f8ff");
    }
  },

  cegielnia(c, los, snieg) {
    cien(c, [[4, 38], [56, 34], [74, 50], [62, 63], [8, 63]], 4, 0.42);
    // Piec: kopuła z cegły, w której widać żar.
    c.save();
    c.beginPath();
    c.moveTo(2, 58);
    c.bezierCurveTo(0, 20, 12, 8, 23, 8);
    c.bezierCurveTo(35, 8, 46, 20, 44, 58);
    c.closePath();
    c.fillStyle = przejscie(c, [2, 20], [46, 50], ["#dc8a62", "#b8583c", "#6e3230"]);
    c.fill();
    c.clip();
    for (let r = 0; r < 15; r++) {
      for (let i = -1; i < 8; i++) {
        c.fillStyle = los() < 0.5 ? `rgba(255,190,140,${los() * 0.3})` : `rgba(70,20,30,${los() * 0.32})`;
        c.fillRect(i * 6.4 + (r % 2) * 3.2, 7 + r * 3.5, 5.8, 3);
      }
      kreska(c, [[0, 6.7 + r * 3.5], [46, 6.7 + r * 3.5]], "rgba(60,24,26,.42)", 0.5);
    }
    c.restore();
    c.fillStyle = przejscie(c, [17, 0], [29, 0], ["#d08060", "#a04c38", "#5e2c2c"]);
    c.fillRect(17, -17, 11, 28);
    for (let i = 0; i < 8; i++) kreska(c, [[17, -14 + i * 3.4], [28, -14 + i * 3.4]], "rgba(60,24,26,.45)", 0.5);
    c.fillStyle = "#7a3a30";
    c.fillRect(15.6, -19, 13.8, 3.2);
    c.fillStyle = "#2a1418";
    c.beginPath();
    c.roundRect(14.4, 40, 17.2, 19, [8.6, 8.6, 0, 0]);
    c.fill();
    c.fillStyle = przejscie(c, [0, 42], [0, 59], ["#8a2a1a", "#f07a2a", "#ffe08a"]);
    c.beginPath();
    c.roundRect(16.6, 43, 12.8, 16, [6.4, 6.4, 0, 0]);
    c.fill();
    if (snieg) {
      c.beginPath();
      c.moveTo(6.4, 24);
      c.bezierCurveTo(10, 11, 17, 7, 23, 7);
      c.bezierCurveTo(30, 7, 37, 12, 40, 24);
      c.bezierCurveTo(33, 18, 29, 24, 23, 19);
      c.bezierCurveTo(17, 25, 12, 18, 6.4, 24);
      c.fillStyle = "#f4f8ff";
      c.fill();
    }
    // Wiata na suszenie i stosy cegieł.
    c.fillStyle = "#33241e";
    c.fillRect(45, 34, 18, 22);
    for (const x of [45.5, 62.5]) kreska(c, [[x, 58], [x, 34]], "#6d4728", 2);
    for (let r = 0; r < 5; r++) {
      for (let i = 0; i < 4; i++) {
        const k = mieszaj("#c96a46", "#a04a36", los());
        c.fillStyle = k;
        c.fillRect(47 + i * 3.8 + (r % 2) * 0.8, 53 - r * 3.6, 3.5, 3.1);
        c.fillStyle = jasniej(k, 0.3);
        c.fillRect(47 + i * 3.8 + (r % 2) * 0.8, 53 - r * 3.6, 3.5, 0.7);
      }
    }
    polac(c, los, [47, 22], [66, 22], [68, 36], [43, 36], "gont", 1, snieg);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4 - r; i++) {
      c.fillStyle = r ? "#d87a54" : "#b8583c";
      c.fillRect(35 + i * 4.4 + r * 2, 60 - r * 3, 4, 2.7);
    }
  },

  pole(c, los, snieg, _w, pora) {
    const B = K * 4;
    c.save();
    c.beginPath();
    c.roundRect(2, 2, B - 4, B - 4, 7);
    c.fillStyle = snieg ? "#c9d3e4" : "#7a5436";
    c.fill();
    c.clip();
    const rzedow = 13;
    for (let r = 0; r < rzedow; r++) {
      const y = 6 + (r * (B - 12)) / (rzedow - 1);
      const fala = (x: number) => Math.sin(x * 0.05 + r) * 0.9;
      const linia = (dy: number): Pkt[] => {
        const l: Pkt[] = [];
        for (let x = 0; x <= B; x += 6) l.push([x, y + dy + fala(x)]);
        return l;
      };
      kreska(c, linia(2.6), snieg ? "#9fb0cc" : "#543626", 3.4);
      kreska(c, linia(-0.6), snieg ? "#ffffff" : "#9a6e48", 2.6);
      for (let x = 4; x < B - 3; x += pora === "wiosna" ? 3.4 : 1.7) {
        const px = x + los() * 1.4;
        const py = y + fala(px) - 0.6;
        if (pora === "wiosna") {
          kreska(c, [[px, py], [px - 1, py - 2.6]], "#7cb84a", 0.7);
          kreska(c, [[px, py], [px + 1, py - 2.9]], "#a4d864", 0.7);
        } else if (pora === "lato") {
          const h = 6 + los() * 3;
          kreska(c, [[px, py + 1], [px + los(), py - h]], mieszaj("#6fa23c", "#a8c44a", los()), 0.8);
          if (los() < 0.6) kreska(c, [[px + 0.4, py - h], [px + 0.8, py - h - 2]], "#cfd46a", 1.1);
        } else if (pora === "jesien") {
          const h = 7.5 + los() * 3;
          const g = los() * 1.6;
          kreska(c, [[px, py + 1.5], [px + g, py - h]], mieszaj("#c08c2c", "#e6b848", los()), 0.75);
          kreska(c, [[px + g, py - h], [px + g + 0.8, py - h - 2.8]], mieszaj("#f4cf62", "#d99a30", los()), 1.5);
        } else if (los() < 0.16) {
          kreska(c, [[px, py], [px + 0.3, py - 2]], "#b98a4a", 0.6);
        }
      }
    }
    if (pora === "lato" || pora === "jesien") {
      for (let i = 0; i < 20; i++) {
        const x = 6 + los() * (B - 12);
        const y = 8 + los() * (B - 14);
        kolo(c, x, y, 1.1, 1, i % 3 ? "#d8402f" : "#5a78d8");
        kolo(c, x, y, 0.4, 0.4, "#2a1a24");
      }
    }
    c.fillStyle = przejscie(c, [0, 0], [B, B], ["rgba(255,236,170,.12)", "rgba(40,20,50,.16)"]);
    c.fillRect(0, 0, B, B);
    c.restore();
    // Strach na wróble.
    if (pora !== "zima") {
      kreska(c, [[96, 40], [96, 16]], "#5c3d22", 1.6);
      kreska(c, [[87, 23], [105, 23]], "#6d4728", 1.4);
      wielokat(c, [[90, 21], [102, 21], [101, 33], [91, 33]], przejscie(c, [90, 0], [102, 0], ["#b8543c", "#7a342c"]));
      kolo(c, 96, 16.5, 3.2, 3.4, "#e6cf94");
      wielokat(c, [[90, 15], [102, 15], [97.6, 8], [94, 8.6]], "#8a6a34");
    }
    plot(c, los, 3, 50, B - 1, snieg);
    plot(c, los, 78, B - 3, B - 1, snieg);
    plot(c, los, 3, B - 3, 5, snieg);
  },

  mlyn(c, los, snieg) {
    cien(c, [[14, 46], [50, 42], [74, 54], [54, 64], [16, 64]], 4, 0.44);
    for (let i = 0; i < 9; i++) kamien(c, los, 13 + i * 4.8, 59 + Math.sin(i * 2) * 0.8, 3.7, 3);
    for (let i = 0; i < 8; i++) kamien(c, los, 15.5 + i * 4.8, 54.6, 3.2, 2.6);
    deski(c, los, [[17, 54], [47, 54], [43, 8], [21, 8]], "#a5744a", 3.4);
    for (const y of [40, 24]) kreska(c, [[18.6 + (40 - y) * 0.09, y], [45.6 - (40 - y) * 0.09, y]], "#5a3820", 1.5);
    drzwi(c, los, 27, 41, 10, 14, "#6b4426");
    okno(c, 28.4, 26.6, 7.2, 6);
    dachSzczytowy(c, los, 32, 9, 16, 17, 9, "gont", snieg, "#94683c");
    kolo(c, OS_MLYNA[0], OS_MLYNA[1], 2.6, 2.6, "#3a2416");
    worek(c, 51, 57, 3.8);
    worek(c, 57, 58.6, 3.4, "#dcc79c");
    worek(c, 9, 58, 3.4);
    if (snieg) zaspa(c, los, 16, 62, 32);
    else kwiatki(c, los, 14, 63, 34, 9);
  },

  piekarnia(c, los, snieg) {
    cien(c, [[4, 40], [60, 38], [76, 50], [64, 63], [8, 63]], 4, 0.42);
    podmurowka(c, los, 4, 58, 34);
    bale(c, los, 5, 36, 31, 21.5, "#a87444");
    drzwi(c, los, 9, 42, 9.5, 15.5, "#7c4a2c");
    okno(c, 24, 43, 8, 6.5);
    // Gliniany piec chlebowy przy ścianie.
    komin(c, los, 47, 7, 28);
    c.beginPath();
    c.moveTo(37, 59);
    c.bezierCurveTo(35, 40, 42, 32, 51, 32);
    c.bezierCurveTo(60, 32, 66, 41, 64, 59);
    c.closePath();
    c.fillStyle = przejscie(c, [38, 34], [64, 58], ["#f2dab4", "#d6a87a", "#8c6050"]);
    c.fill();
    for (let i = 0; i < 9; i++) kolo(c, 40 + los() * 22, 38 + los() * 18, 1.6, 0.7, "rgba(120,74,52,.18)");
    c.fillStyle = "#4a2a24";
    c.beginPath();
    c.roundRect(44.6, 44.6, 12.8, 10.4, [6.4, 6.4, 1, 1]);
    c.fill();
    c.fillStyle = przejscie(c, [0, 46], [0, 55], ["#9a321c", "#ff9a3a", "#ffe79a"]);
    c.beginPath();
    c.roundRect(46.2, 46.4, 9.6, 8, [4.8, 4.8, 1, 1]);
    c.fill();
    dachKalenicowy(c, los, -1, 7, 44, 30, "strzecha", snieg);
    if (snieg) {
      c.beginPath();
      c.moveTo(43, 38);
      c.quadraticCurveTo(51, 27, 61, 39);
      c.quadraticCurveTo(56, 36, 52, 38.6);
      c.quadraticCurveTo(47, 36, 43, 38);
      c.fillStyle = "#f4f8ff";
      c.fill();
    }
    // Stół z bochenkami.
    cienOwalny(c, 28, 63.4, 13, 2, 0.35);
    for (const x of [19, 36]) kreska(c, [[x, 63.4], [x, 59]], "#5c3d22", 1.4);
    wielokat(c, [[16, 57], [39, 57], [40, 60], [15, 60]], przejscie(c, [0, 57], [0, 60], ["#d8aa70", "#8f6238"]));
    for (let i = 0; i < 4; i++) {
      const x = 19.4 + i * 5.4;
      kolo(c, x, 56, 2.7, 1.9, przejscie(c, [x, 54], [x, 58], ["#f2bc6a", "#c47a34", "#8a4c24"]));
      kreska(c, [[x - 1, 54.9], [x + 0.6, 56]], "#fbe3ac", 0.5);
    }
  },

  bajarz(c, los, snieg) {
    cienOwalny(c, 35, 44, 32, 18, 0.22);
    kolo(c, 32, 44, 30, 18, snieg ? "#dfe7f4" : "#a9835a");
    kolo(c, 32, 44, 26, 15, snieg ? "#eef3fb" : "#bd976a");
    // Wiata bajarza: cztery słupy, malowana belka i gontowy daszek.
    cien(c, [[14, 24], [52, 22], [62, 30], [50, 36], [16, 36]], 3, 0.36);
    c.fillStyle = "rgba(46,30,26,.72)";
    c.fillRect(15, 8, 34, 24);
    for (const x of [15, 49]) {
      kreska(c, [[x, 34], [x, 6]], "#5c3d22", 3.4);
      kreska(c, [[x - 0.8, 34], [x - 0.8, 7]], "#c08a52", 1);
      for (const y of [14, 20, 26]) kolo(c, x, y, 1.3, 1.3, y === 20 ? "#d8b04a" : "#b8432f");
    }
    // Rzeźbiony słup z twarzą, przy którym siada opowiadający.
    c.beginPath();
    c.roundRect(28, 10, 8, 23, 2.4);
    c.fillStyle = przejscie(c, [28, 0], [36, 0], ["#d8a468", "#a06c3c", "#5c3a22"]);
    c.fill();
    for (const x of [30.4, 33.6]) kolo(c, x, 16, 0.8, 1, "#2c1a14");
    kreska(c, [[32, 16.4], [32, 19]], "#5c3a22", 0.7);
    kreska(c, [[30.4, 21], [32, 22], [33.6, 21]], "#5c3a22", 0.7);
    for (const y of [25, 28]) kreska(c, [[28.6, y], [32, y + 1.6], [35.4, y]], "#b8432f", 0.9);
    dachKalenicowy(c, los, 8, -12, 48, 21, "gont", snieg);
    kreska(c, [[12, 11], [52, 11]], "#8a5c34", 2);
    for (let x = 15; x < 50; x += 5) wielokat(c, [[x, 12], [x + 4, 12], [x + 2, 15.6]], ["#b8432f", "#e0b04a", "#5a7a8a"][(x / 5) % 3 | 0]);
    // Kłody do siedzenia wokół ognia.
    ognisko(c, los, 32, 48, 7.5);
    for (const [x, y, k] of [[9, 45, 0.9], [55, 45, -0.9], [18, 57, 0.35], [46, 57, -0.35]]) {
      c.save();
      c.translate(x, y);
      c.rotate(k);
      cienOwalny(c, 1, 2.4, 6.6, 1.6, 0.35);
      c.beginPath();
      c.roundRect(-6, -2, 12, 4.4, 2.2);
      c.fillStyle = przejscie(c, [0, -2], [0, 2.4], snieg ? ["#fff", "#94683c", "#54361f"] : ["#cc9a62", "#94683c", "#54361f"]);
      c.fill();
      kolo(c, 5.4, 0.2, 1.3, 2, "#e6c088");
      c.restore();
    }
  },
};

export function rysunekBudynku(
  typ: TypBudynku, szer: number, wys: number, pora: PoraRoku, wariant = 0,
): Rysunek {
  return {
    szer: szer * K + LEWO + PRAWO,
    wys: wys * K + GORA + DOL,
    kx: LEWO,
    ky: GORA,
    maluj(c) {
      MALUJ[typ](c, losRysunku(typ.length * 31 + typ.charCodeAt(1) + wariant * 7), pora === "zima", wariant, pora);
    },
  };
}

/** Skrzydła młyna: cztery ramy z płótnem, osobno, bo się kręcą. */
export const SKRZYDLA: Rysunek = {
  szer: 72, wys: 72, kx: 36, ky: 36,
  maluj(c) {
    for (let i = 0; i < 4; i++) {
      c.save();
      c.rotate((i * Math.PI) / 2 + 0.4);
      wielokat(c, [[1.4, -8], [9.6, -9], [9, -33], [1.4, -34]], "rgba(28,18,34,.2)");
      wielokat(c, [[0.6, -8], [8.6, -9], [8, -33], [0.6, -34]], przejscie(c, [0, -8], [8, -34], ["#e9dcbc", "#fbf3dc", "#d6c49a"]));
      for (let y = -11; y > -34; y -= 4.4) kreska(c, [[0, y], [8.4, y - 0.4]], "#8a5c34", 0.8);
      kreska(c, [[8.6, -9], [8, -33.4]], "#8a5c34", 1);
      kreska(c, [[0, 0], [0, -35]], "#4f3220", 2.2);
      kreska(c, [[-0.5, 0], [-0.5, -34.6]], "#a87644", 0.7);
      c.restore();
    }
    kolo(c, 0, 0, 3.2, 3.2, "#4f3220");
    kolo(c, -0.6, -0.6, 1.6, 1.6, "#d8a468");
  },
};

/** Rusztowanie na plac budowy: stoi, dopóki spod niego nie wyrośnie budynek. */
export function rysunekRusztowania(szer: number, wys: number): Rysunek {
  const w = szer * K;
  const h = wys * K;
  return {
    szer: w + 16, wys: h + 26, kx: 8, ky: 18,
    maluj(c) {
      const los = losRysunku(szer * 10 + wys);
      const gora = Math.max(-14, h - 78);
      for (const x of [2, w - 2]) {
        kreska(c, [[x, h], [x, gora]], "#4f3220", 2.4);
        kreska(c, [[x - 0.6, h], [x - 0.6, gora]], "#c99a62", 0.8);
      }
      for (let y = h - 12; y > gora; y -= 19) {
        kreska(c, [[-2, y], [w + 2, y]], "#5c3d22", 2.2);
        kreska(c, [[-2, y - 0.7], [w + 2, y - 0.7]], "#d6a86c", 0.8);
      }
      kreska(c, [[2, h - 2], [w - 2, Math.max(gora, h - 50)]], "#7a5432", 1.3);
      stertaBali(c, los, w - 16, h + 3, 3, 2.2);
      kreska(c, [[8, h + 2], [15, gora + 12]], "#a87644", 1);
      kreska(c, [[12, h + 2], [19, gora + 12]], "#a87644", 1);
      for (let i = 0; i < 9; i++) {
        const t = i / 9;
        const y = h + (gora + 12 - h) * t;
        kreska(c, [[8 + 7 * t, y], [12 + 7 * t, y]], "#c99a62", 0.8);
      }
    },
  };
}

/** Wydeptany plac pod budowę, zanim cokolwiek stanie. */
export function rysunekPlacu(szer: number, wys: number): Rysunek {
  const w = szer * K;
  const h = wys * K;
  return {
    szer: w + 8, wys: h + 8, kx: 4, ky: 4,
    maluj(c) {
      const los = losRysunku(szer + wys * 7);
      c.beginPath();
      c.roundRect(1, 1, w - 2, h - 2, 8);
      c.fillStyle = przejscie(c, [0, 0], [w, h], ["rgba(168,126,84,.92)", "rgba(122,86,58,.92)"]);
      c.fill();
      for (let i = 0; i < (w * h) / 60; i++) kolo(c, 4 + los() * (w - 8), 4 + los() * (h - 8), 1.4, 0.7, los() < 0.5 ? "rgba(80,50,34,.35)" : "rgba(232,196,142,.35)");
      for (const [x, y] of [[3, 3], [w - 3, 3], [3, h - 3], [w - 3, h - 3]] as Pkt[]) {
        kreska(c, [[x, y + 1], [x, y - 5]], "#5c3d22", 1.6);
        kolo(c, x, y - 5, 0.9, 0.6, "#e6c088");
      }
      kreska(c, [[3, 0], [w - 3, 0], [w - 3, h - 6], [3, h - 6], [3, 0]], "rgba(246,226,176,.8)", 0.5);
    },
  };
}

/** Wóz osadników z budą z płótna, w drodze do następnego miejsca krainy. */
export const WOZ: Rysunek = {
  szer: 62, wys: 40, kx: 31, ky: 34,
  maluj(c) {
    c.translate(-31, -34);
    cienOwalny(c, 32, 35, 29, 3.6, 0.4);
    // Wół w zaprzęgu.
    c.beginPath();
    c.roundRect(42, 19, 16, 9, 4);
    c.fillStyle = przejscie(c, [0, 19], [0, 28], ["#c69466", "#8a5c3c"]);
    c.fill();
    for (const x of [44, 47, 53, 56]) kreska(c, [[x, 27], [x, 34]], "#6d4630", 2);
    kolo(c, 59, 20, 3.2, 3, "#b07e54");
    kreska(c, [[58, 17.4], [56.4, 14.6]], "#f4e8cc", 1.1);
    kreska(c, [[60.4, 17.4], [62, 15]], "#f4e8cc", 1.1);
    kolo(c, 60, 19.6, 0.5, 0.6, "#20141a");
    kreska(c, [[34, 25], [46, 22]], "#6d4728", 1.4);
    wielokat(c, [[5, 20], [36, 20], [34, 28], [7, 28]], przejscie(c, [0, 20], [0, 28], ["#c08a52", "#7a5030"]));
    kreska(c, [[6, 24], [35, 24]], "#4f3220", 0.7);
    c.beginPath();
    c.moveTo(6, 20.5);
    c.bezierCurveTo(5, 2, 35, 2, 35, 20.5);
    c.closePath();
    c.fillStyle = przejscie(c, [6, 4], [35, 20], ["#fffaf0", "#f0e2c4", "#c4ac84"]);
    c.fill();
    for (const x of [13, 20.5, 28]) {
      c.beginPath();
      c.moveTo(x, 20.4);
      c.quadraticCurveTo(x + (x - 20.5) * 0.12, 9, x, 7.4);
      c.strokeStyle = "rgba(122,88,54,.45)";
      c.lineWidth = 0.8;
      c.stroke();
    }
    for (const x of [12, 29]) {
      kolo(c, x, 30, 5.2, 5.2, "#4f3220");
      kolo(c, x, 30, 3.9, 3.9, "#a87a4a");
      for (let i = 0; i < 4; i++) {
        const k = (i * Math.PI) / 4;
        kreska(c, [[x - Math.cos(k) * 4.2, 30 - Math.sin(k) * 4.2], [x + Math.cos(k) * 4.2, 30 + Math.sin(k) * 4.2]], "#4f3220", 0.9);
      }
      kolo(c, x, 30, 1.3, 1.3, "#d8a468");
    }
  },
};

/** Ognisko świąteczne z wieńcami na żerdziach. */
export const OGNISKO: Rysunek = {
  szer: 72, wys: 64, kx: 36, ky: 46,
  maluj(c) {
    const los = losRysunku(5);
    kolo(c, 0, 2, 30, 13, "rgba(140,100,66,.55)");
    const zerdzie: Pkt[] = [[-28, 0], [-15, -9], [15, -9], [28, 0]];
    for (const [x, y] of zerdzie) {
      kreska(c, [[x, y + 6], [x, y - 24]], "#5c3d22", 1.8);
      kreska(c, [[x - 0.4, y + 6], [x - 0.4, y - 23]], "#c08a52", 0.6);
    }
    zerdzie.slice(1).forEach(([x, y], i) => {
      const [px, py] = zerdzie[i];
      for (let t = 0.1; t < 1; t += 0.16) {
        const gx = px + (x - px) * t;
        const gy = py + (y - py) * t - 23 + Math.sin(t * Math.PI) * 5;
        wielokat(c, [[gx - 1.6, gy], [gx + 1.6, gy], [gx, gy + 3.4]], ["#c9402f", "#f0c04a", "#5a8a5a", "#f4ead0"][Math.floor(los() * 4)]);
      }
    });
    for (const [x, y] of zerdzie) {
      for (let i = 0; i < 10; i++) {
        const k = (i / 10) * Math.PI * 2;
        kolo(c, x + Math.cos(k) * 3, y - 25 + Math.sin(k) * 3, 1.3, 1.3, i % 3 ? "#6a9a4a" : "#f2d060");
      }
    }
    ognisko(c, los, 0, 2, 11);
  },
};