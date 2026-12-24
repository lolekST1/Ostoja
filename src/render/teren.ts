/**
 * Ostoja: ziemia pod stopami.
 *
 * Cała mapa to jeden prostokąt i jeden program na karcie graficznej. Dostaje
 * dwie malutkie tekstury (piksel na kafelek: ile tu wody, skały, lasu, ścieżki)
 * i z nich maluje łąkę, brzegi, wodę i śnieg. Miękkie granice biorą się stąd,
 * że karta czyta między pikselami, a szum wygina jej to czytanie.
 */

import Phaser from "phaser";

import type { Mapa, PoraRoku } from "../sim/typy.ts";
import { indeks } from "../sim/mapa.ts";
import { losRysunku } from "./pedzel.ts";

/** Ile kafelków krajobrazu ciągnie się za krawędzią mapy, niedostępnych. */
export const OBRZEZE = 9;

const WIERZCHOLKI = `
precision highp float;
uniform mat4 uProjectionMatrix;
uniform mat4 uViewMatrix;
uniform vec2 uResolution;
attribute vec2 inPosition;
varying vec2 vKafelek;
void main() {
  gl_Position = uProjectionMatrix * uViewMatrix * vec4(inPosition, 1.0, 1.0);
  vKafelek = inPosition / 32.0;
}`;

const PIKSELE = `
precision highp float;
varying vec2 vKafelek;
uniform sampler2D uTeren;
uniform sampler2D uPokrycie;
uniform sampler2D uSzum;
uniform vec2 uRozmiar;
uniform float uCzas;
uniform vec3 uTrawaA;
uniform vec3 uTrawaB;
uniform vec3 uSciolka;
uniform float uSnieg;

// Odczyt wygładzony krzywą, nie prostą: bez tego widać romby między kafelkami.
vec3 miekko(sampler2D t, vec2 p) {
  p -= 0.5;
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 f2 = f * f;
  vec2 f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 g0 = w0 + w1;
  vec2 g1 = 1.0 - g0;
  vec2 a = (i - 0.5 + w1 / g0) / uRozmiar;
  vec2 b = (i + 1.5 + w3 / g1) / uRozmiar;
  return (texture2D(t, a).rgb * g0.x + texture2D(t, vec2(b.x, a.y)).rgb * g1.x) * g0.y
       + (texture2D(t, vec2(a.x, b.y)).rgb * g0.x + texture2D(t, b).rgb * g1.x) * g1.y;
}

void main() {
  vec2 p = vKafelek;
  vec3 duzy = texture2D(uSzum, p * 0.031).rgb;
  vec3 sredni = texture2D(uSzum, p * 0.123 + 0.37).rgb;
  vec3 drobny = texture2D(uSzum, p * 0.47).rgb;
  vec2 wygiecie = (sredni.rg - 0.5) * 1.15 + (drobny.gr - 0.5) * 0.34;

  vec3 t = miekko(uTeren, p + wygiecie);     // woda, skała, glina
  vec3 o = miekko(uPokrycie, p + wygiecie);  // las, goła ziemia, ścieżka

  // Pagórki: różnica szumu w stronę słońca udaje światło na nierównym gruncie.
  float stok = texture2D(uSzum, p * 0.123 + 0.37 + vec2(0.012)).r - sredni.r;
  float zdzbla = texture2D(uSzum, p * vec2(1.9, 0.75)).b;
  float ziarno = texture2D(uSzum, p * 2.3).b;

  // Łąka.
  vec3 kolor = mix(uTrawaA, uTrawaB, smoothstep(0.3, 0.7, duzy.r * 0.55 + sredni.g * 0.45));
  kolor *= 0.84 + zdzbla * 0.32;
  kolor += (duzy.g - 0.5) * vec3(0.10, 0.07, 0.0);

  // Ściółka pod drzewami.
  float las = smoothstep(0.12, 0.62, o.r + (sredni.r - 0.5) * 0.35);
  kolor = mix(kolor, uSciolka * (0.72 + ziarno * 0.5), las * 0.86);

  // Goła ziemia i wydeptane ścieżki.
  vec3 ziemia = mix(vec3(0.60, 0.45, 0.30), vec3(0.74, 0.59, 0.40), sredni.g) * (0.82 + ziarno * 0.34);
  kolor = mix(kolor, ziemia, smoothstep(0.34, 0.62, o.g + (drobny.r - 0.5) * 0.5) * 0.92);
  float sciezka = smoothstep(0.16, 0.5, o.b + (drobny.g - 0.5) * 0.34);
  kolor = mix(kolor, ziemia * 1.07, sciezka * 0.85);

  // Glina.
  float glina = smoothstep(0.26, 0.52, t.b + (drobny.r - 0.5) * 0.3);
  vec3 barwaGliny = mix(vec3(0.70, 0.39, 0.24), vec3(0.88, 0.58, 0.38), sredni.r) * (0.8 + ziarno * 0.38);
  kolor = mix(kolor, barwaGliny, glina * 0.95);

  // Skaliste podłoże.
  float skala = smoothstep(0.2, 0.55, t.g + (drobny.g - 0.5) * 0.35);
  vec3 barwaSkaly = mix(vec3(0.45, 0.44, 0.47), vec3(0.66, 0.64, 0.61), sredni.g) * (0.74 + ziarno * 0.5);
  kolor = mix(kolor, barwaSkaly, skala * 0.93);

  kolor *= 1.0 + stok * 1.5;

  // Śnieg kładzie się płatami, a na ścieżkach i ściółce jest go mniej.
  float platy = smoothstep(0.0, 0.32, uSnieg * 1.3 - (1.0 - sredni.g * 0.6 - duzy.r * 0.4) * 0.62 - sciezka * 0.34 - las * 0.12);
  vec3 snieg = mix(vec3(0.80, 0.86, 0.96), vec3(0.98, 0.99, 1.0), clamp(0.5 + stok * 7.0 + (sredni.r - 0.5) * 0.8, 0.0, 1.0));
  snieg += (ziarno - 0.5) * 0.05;
  kolor = mix(kolor, snieg, platy * 0.95);

  // Woda: piasek, mokry brzeg, piana, płycizna i głębia.
  float w = t.r + (drobny.r - 0.5) * 0.06;
  vec3 piasek = mix(vec3(0.86, 0.76, 0.54), vec3(0.95, 0.87, 0.67), sredni.r) * (0.88 + ziarno * 0.24);
  piasek = mix(piasek, snieg, uSnieg * 0.8);
  kolor = mix(kolor, piasek, smoothstep(0.17, 0.31, w) * 0.94);
  kolor *= 1.0 - smoothstep(0.31, 0.39, w) * 0.28;

  float woda = smoothstep(0.385, 0.41, w);
  if (woda > 0.0) {
    float glebia = smoothstep(0.4, 0.96, w);
    vec2 nurt = vec2(uCzas * 0.011, uCzas * 0.007);
    float f1 = texture2D(uSzum, p * 0.19 + nurt).r;
    float f2 = texture2D(uSzum, p * 0.27 - nurt.yx * 1.3).g;
    vec3 ton = mix(vec3(0.42, 0.74, 0.70), vec3(0.10, 0.36, 0.52), glebia);
    ton += (f1 - f2) * vec3(0.10, 0.17, 0.17);
    // Zmarszczki: tam, gdzie dwa szumy się spotykają, błyska słońce.
    float fale = 1.0 - smoothstep(0.0, 0.028, abs(f1 - f2));
    ton += fale * (0.09 + 0.13 * glebia) * smoothstep(0.42, 0.7, texture2D(uSzum, p * 0.61 + nurt * 2.0).b);
    // Cień skarpy od północy i piana, która podpływa do brzegu i odpływa.
    float skarpa = texture2D(uTeren, (p + wygiecie - vec2(0.12, 0.5)) / uRozmiar).r;
    ton *= 0.66 + 0.34 * smoothstep(0.15, 0.62, skarpa);
    float przyplyw = sin(uCzas * 0.9 + sredni.r * 18.0) * 0.016;
    float piana = smoothstep(0.405, 0.42, w) - smoothstep(0.435 + przyplyw, 0.475 + przyplyw, w + (drobny.g - 0.5) * 0.05);
    float druga = 1.0 - smoothstep(0.0, 0.014, abs(w - 0.53 - przyplyw * 2.0 + (sredni.g - 0.5) * 0.1));
    ton = mix(ton, vec3(0.95, 0.99, 0.97), clamp(piana * 0.8 + druga * 0.24 * drobny.r, 0.0, 1.0) * (1.0 - uSnieg));

    // Lód z rysami i przewianym śniegiem.
    float rysa = 1.0 - smoothstep(0.0, 0.012, abs(sredni.r - drobny.g * 0.4 - 0.3));
    vec3 lod = mix(vec3(0.80, 0.91, 0.97), vec3(0.50, 0.70, 0.84), glebia * 0.8) + (sredni.g - 0.5) * 0.14;
    lod += rysa * 0.16;
    lod = mix(lod, snieg, smoothstep(0.5, 0.68, duzy.g * 0.4 + sredni.r * 0.6) * 0.75);
    ton = mix(ton, lod, smoothstep(0.35, 0.9, uSnieg));
    kolor = mix(kolor, ton, woda);
  }

  // Za krawędzią mapy krajobraz rozpływa się w cieniu.
  vec2 poza = max(vec2(${OBRZEZE}.0) - p, p - (uRozmiar - ${OBRZEZE}.0));
  float dal = clamp(max(poza.x, poza.y) / 7.0, 0.0, 1.0);
  kolor = mix(kolor, vec3(0.078, 0.125, 0.137), dal * dal * (3.0 - 2.0 * dal));

  gl_FragColor = vec4(kolor, 1.0);
}`;

type Rgb = [number, number, number];
interface Barwy {
  uTrawaA: Rgb;
  uTrawaB: Rgb;
  uSciolka: Rgb;
  uSnieg: number;
}
const BARWY: Record<PoraRoku, Barwy> = {
  wiosna: { uTrawaA: [0.41, 0.62, 0.25], uTrawaB: [0.62, 0.77, 0.34], uSciolka: [0.33, 0.44, 0.22], uSnieg: 0 },
  lato: { uTrawaA: [0.37, 0.54, 0.22], uTrawaB: [0.63, 0.68, 0.31], uSciolka: [0.26, 0.35, 0.18], uSnieg: 0 },
  jesien: { uTrawaA: [0.55, 0.52, 0.24], uTrawaB: [0.75, 0.62, 0.31], uSciolka: [0.52, 0.31, 0.16], uSnieg: 0 },
  zima: { uTrawaA: [0.56, 0.55, 0.40], uTrawaB: [0.68, 0.65, 0.50], uSciolka: [0.42, 0.38, 0.33], uSnieg: 1 },
};

/** Szum, który na brzegach styka się sam ze sobą, więc można go kłaść bez szwu. */
function plotnoSzumu(): HTMLCanvasElement {
  const n = 256;
  const los = losRysunku(11);
  const warstwa = (okres: number): ((x: number, y: number) => number) => {
    const w = Float32Array.from({ length: okres * okres }, los);
    return (x, y) => {
      const fx = (x / n) * okres;
      const fy = (y / n) * okres;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      const s = (t: number) => t * t * (3 - 2 * t);
      const tx = s(fx - ix);
      const ty = s(fy - iy);
      const v = (a: number, b: number) => w[(b % okres) * okres + (a % okres)];
      return (v(ix, iy) * (1 - tx) + v(ix + 1, iy) * tx) * (1 - ty)
        + (v(ix, iy + 1) * (1 - tx) + v(ix + 1, iy + 1) * tx) * ty;
    };
  };
  const suma = (okresy: number[]) => {
    const w = okresy.map(warstwa);
    return (x: number, y: number) => {
      let s = 0;
      let m = 0;
      w.forEach((f, i) => {
        s += f(x, y) / 2 ** i;
        m += 1 / 2 ** i;
      });
      return Math.max(0, Math.min(1, (s / m - 0.5) * 1.5 + 0.5));
    };
  };
  const kanaly = [suma([6, 12, 24, 48]), suma([5, 11, 23, 47]), suma([64, 128])];
  const plotno = document.createElement("canvas");
  plotno.width = plotno.height = n;
  const c = plotno.getContext("2d")!;
  const obraz = c.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    for (let k = 0; k < 3; k++) obraz.data[i * 4 + k] = kanaly[k](i % n, Math.floor(i / n)) * 255;
    obraz.data[i * 4 + 3] = 255;
  }
  c.putImageData(obraz, 0, 0);
  return plotno;
}

export class Teren {
  private prostokat: Phaser.GameObjects.Shader;
  private tekstury: Phaser.Textures.CanvasTexture[];
  private piksele: ImageData[];
  private barwy: Barwy;
  private cel: Barwy;
  private szer: number;
  private wys: number;

  constructor(scena: Phaser.Scene, mapa: Mapa, pora: PoraRoku) {
    this.szer = mapa.szerokosc + OBRZEZE * 2;
    this.wys = mapa.wysokosc + OBRZEZE * 2;
    this.barwy = structuredClone(BARWY[pora]);
    this.cel = BARWY[pora];

    scena.textures.addCanvas("szum", plotnoSzumu());
    this.tekstury = ["teren", "pokrycie"].map((k) => scena.textures.createCanvas(k, this.szer, this.wys)!);
    this.piksele = this.tekstury.map((t) => t.context.createImageData(this.szer, this.wys));
    for (const p of this.piksele) p.data.fill(255);

    const trzy = (v: Rgb) => ({ type: "3f", value: { x: v[0], y: v[1], z: v[2] } });
    const program = new Phaser.Display.BaseShader("teren", PIKSELE, WIERZCHOLKI, {
      uTeren: { type: "sampler2D", value: null },
      uPokrycie: { type: "sampler2D", value: null },
      uSzum: { type: "sampler2D", value: null },
      uRozmiar: { type: "2f", value: { x: this.szer, y: this.wys } },
      uCzas: { type: "1f", value: 0 },
      uTrawaA: trzy(this.barwy.uTrawaA),
      uTrawaB: trzy(this.barwy.uTrawaB),
      uSciolka: trzy(this.barwy.uSciolka),
      uSnieg: { type: "1f", value: this.barwy.uSnieg },
    });
    const px = 32;
    this.prostokat = scena.add
      .shader(program, -OBRZEZE * px, -OBRZEZE * px, this.szer * px, this.wys * px)
      .setOrigin(0, 0)
      .setDepth(-1e6);
    this.prostokat.setSampler2D("uTeren", "teren", 0);
    this.prostokat.setSampler2D("uPokrycie", "pokrycie", 1);
    this.prostokat.setSampler2D("uSzum", "szum", 2);
  }

  /**
   * Przepisuje mapę do tekstur. To niecałe cztery tysiące pikseli, więc zawsze
   * idzie całość; oszczędza się na drzewach i skałach, których są tysiące.
   */
  wpisz(mapa: Mapa, wydeptane: Float32Array, pelnaGlina: number, pelnyLas: number): void {
    const [a, b] = this.piksele;
    for (let y = 0; y < this.wys; y++) {
      for (let x = 0; x < this.szer; x++) {
        const mx = Math.max(0, Math.min(mapa.szerokosc - 1, x - OBRZEZE));
        const my = Math.max(0, Math.min(mapa.wysokosc - 1, y - OBRZEZE));
        const i = indeks(mapa, mx, my);
        const k = mapa.kafelki[i];
        const d = (y * this.szer + x) * 4;
        a.data[d] = k.teren === "woda" ? 255 : 0;
        a.data[d + 1] = k.teren === "skala" ? 255 : 0;
        a.data[d + 2] = k.teren === "glina" ? 110 + 145 * Math.min(1, k.zasob / pelnaGlina) : 0;
        b.data[d] = k.teren === "las" ? 90 + 165 * Math.min(1, k.zasob / pelnyLas) : 0;
        b.data[d + 1] = k.teren === "ziemia" ? 255 : 0;
        b.data[d + 2] = Math.min(1, wydeptane[i]) * 255;
      }
    }
    this.tekstury.forEach((t, i) => {
      t.context.putImageData(this.piksele[i], 0, 0);
      t.refresh();
    });
  }

  ustawPore(pora: PoraRoku, odRazu: boolean): void {
    this.cel = BARWY[pora];
    if (odRazu) this.barwy = structuredClone(this.cel);
  }

  /** Woda płynie, a pora roku przychodzi stopniowo, przez jakieś dwie sekundy. */
  krok(ms: number): void {
    const t = Math.min(1, ms / 700);
    const ustaw = (k: string, v: unknown) => this.prostokat.setUniform(`${k}.value`, v);
    for (const k of ["uTrawaA", "uTrawaB", "uSciolka"] as const) {
      this.barwy[k] = this.barwy[k].map((v, i) => v + (this.cel[k][i] - v) * t) as Rgb;
      ustaw(k, { x: this.barwy[k][0], y: this.barwy[k][1], z: this.barwy[k][2] });
    }
    this.barwy.uSnieg += (this.cel.uSnieg - this.barwy.uSnieg) * t;
    ustaw("uSnieg", this.barwy.uSnieg);
    ustaw("uCzas", performance.now() / 1000);
  }
}
