/**
 * Ostoja: wspólne pociągnięcia pędzla dla rysunków z kodu.
 *
 * Cała grafika świata powstaje na zwykłym canvasie przy starcie gry. Nie ma
 * plików do wczytania, więc każdy budynek i każde drzewo da się narysować
 * w dowolnej wielkości: ten sam rysunek idzie na mapę i do miniatury w menu.
 *
 * Jednostką jest piksel świata (kafelek ma 32), światło pada z lewej góry.
 */

export type C = CanvasRenderingContext2D;
export type Pkt = [number, number];
export type Los = () => number;

/**
 * Los wyłącznie do rysunku: ten sam budynek ma wyglądać tak samo po każdym
 * wczytaniu. Z symulacją nie ma nic wspólnego.
 */
export function losRysunku(ziarno: number): Los {
  let a = (ziarno * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Jeden rysunek: rozmiar pola, punkt zaczepienia i sposób namalowania. */
export interface Rysunek {
  szer: number;
  wys: number;
  /** Punkt, który trafia w podane miejsce mapy. */
  kx: number;
  ky: number;
  maluj: (c: C) => void;
}

/** Miesza dwa kolory `#rrggbb`. */
export function mieszaj(a: string, b: string, t: number): string {
  const n = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  const s = [0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t));
  return `#${s.map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, "0")).join("")}`;
}
export const jasniej = (k: string, t: number) => mieszaj(k, "#fff2d0", t);
export const ciemniej = (k: string, t: number) => mieszaj(k, "#1c1420", t);

export function przejscie(c: C, a: Pkt, b: Pkt, kolory: string[]): CanvasGradient {
  const g = c.createLinearGradient(a[0], a[1], b[0], b[1]);
  kolory.forEach((k, i) => g.addColorStop(i / Math.max(1, kolory.length - 1), k));
  return g;
}

export function sciezka(c: C, pkt: Pkt[]): void {
  c.beginPath();
  pkt.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}

export function wielokat(c: C, pkt: Pkt[], wypelnienie: string | CanvasGradient): void {
  sciezka(c, pkt);
  c.fillStyle = wypelnienie;
  c.fill();
}

export function kolo(
  c: C, x: number, y: number, rx: number, ry: number, wypelnienie: string | CanvasGradient,
): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = wypelnienie;
  c.fill();
}

export function kreska(c: C, pkt: Pkt[], kolor: string, grubosc: number): void {
  c.beginPath();
  pkt.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = kolor;
  c.lineWidth = grubosc;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.stroke();
}

/**
 * Miękki cień. Kształt maluje się daleko poza płótnem, a na płótno trafia sam
 * jego cień: `ctx.filter` byłby prostszy, ale Safari na tablecie go nie zna.
 */
export function cien(c: C, pkt: Pkt[], rozmycie = 3, moc = 0.38): void {
  const skala = c.getTransform().a;
  const daleko = 4000;
  c.save();
  c.shadowColor = `rgba(24,20,44,${moc})`;
  c.shadowBlur = rozmycie * skala;
  c.shadowOffsetX = daleko * skala;
  wielokat(c, pkt.map(([x, y]) => [x - daleko, y] as Pkt), "#000");
  c.restore();
}

export function cienOwalny(c: C, x: number, y: number, rx: number, ry: number, moc = 0.38): void {
  const pkt: Pkt[] = [];
  for (let i = 0; i < 20; i++) {
    const k = (i / 20) * Math.PI * 2;
    pkt.push([x + Math.cos(k) * rx, y + Math.sin(k) * ry]);
  }
  cien(c, pkt, Math.max(1.5, ry * 0.5), moc);
}

// ---------------------------------------------------------------------------
// Drewno i kamień
// ---------------------------------------------------------------------------

/** Ściana z bali na zrąb: okrąglaki jeden na drugim i czoła wystające na rogach. */
export function bale(
  c: C, los: Los, x: number, y: number, w: number, h: number, kolor = "#9a6a3c",
): void {
  const n = Math.max(3, Math.round(h / 3.9));
  const hb = h / n;
  for (let i = 0; i < n; i++) {
    const yb = y + i * hb;
    const k = mieszaj(kolor, i % 2 ? "#7c5230" : "#b98550", los() * 0.45);
    const wyst = i % 2 ? 1.2 : 2.6;
    c.beginPath();
    c.roundRect(x - wyst, yb, w + wyst * 2, hb + 0.25, hb / 2);
    c.fillStyle = przejscie(c, [0, yb], [0, yb + hb], [
      jasniej(k, 0.32), k, ciemniej(k, 0.2), ciemniej(k, 0.55),
    ]);
    c.fill();
    for (let j = 0; j < w / 9; j++) {
      const xs = x + los() * w * 0.85;
      const ys = yb + hb * (0.3 + los() * 0.4);
      kreska(c, [[xs, ys], [xs + 3 + los() * 7, ys + (los() - 0.5) * 0.5]], ciemniej(k, 0.35), 0.28);
    }
    for (const xc of [x - wyst + 0.6, x + w + wyst - 0.6]) {
      kolo(c, xc, yb + hb / 2, hb * 0.42, hb * 0.48, jasniej(k, 0.42));
      kolo(c, xc, yb + hb / 2, hb * 0.2, hb * 0.24, ciemniej(k, 0.15));
    }
  }
  // Ściana jest ciemniejsza pod okapem i z prawej, bo słońce stoi z lewej.
  c.fillStyle = przejscie(c, [0, y], [0, y + h * 0.5], ["rgba(28,16,30,.5)", "rgba(28,16,30,0)"]);
  c.fillRect(x - 2.6, y, w + 5.2, h * 0.5);
  c.fillStyle = przejscie(c, [x, 0], [x + w, 0], ["rgba(255,214,140,.14)", "rgba(28,16,40,.26)"]);
  c.fillRect(x - 2.6, y, w + 5.2, h);
}

/** Ściana z pionowych desek: stodoła, młyn, kapliczka. */
export function deski(c: C, los: Los, pkt: Pkt[], kolor: string, szer = 3.2): void {
  const xs = pkt.map((p) => p[0]);
  const ys = pkt.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  c.save();
  sciezka(c, pkt);
  c.clip();
  for (let x = x0; x < x1; x += szer) {
    const k = mieszaj(kolor, los() < 0.5 ? ciemniej(kolor, 0.3) : jasniej(kolor, 0.25), los() * 0.7);
    c.fillStyle = przejscie(c, [x, 0], [x + szer, 0], [jasniej(k, 0.18), k, ciemniej(k, 0.18)]);
    c.fillRect(x, y0, szer + 0.2, y1 - y0);
    c.fillStyle = ciemniej(kolor, 0.6);
    c.fillRect(x + szer - 0.3, y0, 0.35, y1 - y0);
    if (los() < 0.5) kolo(c, x + szer * 0.45, y0 + los() * (y1 - y0), 0.45, 0.7, ciemniej(k, 0.45));
  }
  c.fillStyle = przejscie(c, [x0, 0], [x1, 0], ["rgba(255,214,140,.16)", "rgba(28,16,40,.3)"]);
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.restore();
}

export function kamien(c: C, los: Los, x: number, y: number, rx: number, ry: number, k = "#9a9790"): void {
  const pkt: Pkt[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const kat = (i / n) * Math.PI * 2;
    const r = 0.84 + los() * 0.24;
    pkt.push([x + Math.cos(kat) * rx * r, y + Math.sin(kat) * ry * r]);
  }
  c.save();
  c.beginPath();
  pkt.forEach((p, i) => {
    const q = pkt[(i + 1) % n];
    const sx = (p[0] + q[0]) / 2;
    const sy = (p[1] + q[1]) / 2;
    if (i === 0) c.moveTo((pkt[n - 1][0] + p[0]) / 2, (pkt[n - 1][1] + p[1]) / 2);
    c.quadraticCurveTo(p[0], p[1], sx, sy);
  });
  c.closePath();
  c.fillStyle = przejscie(c, [x - rx * 0.6, y - ry], [x + rx * 0.5, y + ry], [
    jasniej(k, 0.5), k, ciemniej(k, 0.42),
  ]);
  c.fill();
  c.clip();
  for (let i = 0; i < 4; i++) {
    const xp = x + (los() - 0.5) * rx * 1.6;
    const yp = y + (los() - 0.5) * ry * 1.6;
    kolo(c, xp, yp, rx * 0.2, ry * 0.12, los() < 0.5 ? "rgba(255,255,240,.16)" : "rgba(30,24,44,.16)");
  }
  c.restore();
}

/** Podmurówka z polnych kamieni. */
export function podmurowka(c: C, los: Los, x: number, y: number, w: number): void {
  for (let i = x; i < x + w; ) {
    const r = 1.7 + los() * 1.3;
    kamien(c, los, i + r, y + los() * 0.5, r, 1.6 + los() * 0.6, mieszaj("#8d8a86", "#a89c88", los()));
    i += r * 1.75;
  }
}

export function drzwi(c: C, los: Los, x: number, y: number, w: number, h: number, kolor = "#6b4426"): void {
  c.fillStyle = "#3a2416";
  c.beginPath();
  c.roundRect(x - 0.9, y - 0.9, w + 1.8, h + 0.9, [w * 0.28, w * 0.28, 0, 0]);
  c.fill();
  c.save();
  c.beginPath();
  c.roundRect(x, y, w, h, [w * 0.22, w * 0.22, 0, 0]);
  c.clip();
  deski(c, los, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], kolor, w / 3.4);
  c.restore();
  kreska(c, [[x + 0.6, y + h * 0.28], [x + w * 0.8, y + h * 0.28]], "#2c2024", 0.6);
  kreska(c, [[x + 0.6, y + h * 0.74], [x + w * 0.8, y + h * 0.74]], "#2c2024", 0.6);
  kolo(c, x + w * 0.8, y + h * 0.54, 0.55, 0.55, "#d8b25a");
}

/** Okno ze światłem w środku: chata ma wyglądać na zamieszkaną. */
export function okno(c: C, x: number, y: number, w: number, h: number): void {
  c.fillStyle = "#4a2f1a";
  c.beginPath();
  c.roundRect(x - 1, y - 1, w + 2, h + 2, 0.8);
  c.fill();
  c.fillStyle = przejscie(c, [x, y], [x + w, y + h], ["#ffe9a8", "#ffbf5c", "#e08a3a"]);
  c.fillRect(x, y, w, h);
  kreska(c, [[x + w / 2, y], [x + w / 2, y + h]], "#4a2f1a", 0.6);
  kreska(c, [[x, y + h / 2], [x + w, y + h / 2]], "#4a2f1a", 0.6);
  kreska(c, [[x - 1.4, y + h + 1.3], [x + w + 1.4, y + h + 1.3]], "#c08a52", 1);
}

export function komin(c: C, los: Los, x: number, y: number, h: number): void {
  c.fillStyle = przejscie(c, [x, 0], [x + 6, 0], ["#c9a58a", "#a5765c", "#6d4a44"]);
  c.fillRect(x, y, 6, h);
  for (let i = 0; i < h / 2; i++) {
    c.fillStyle = `rgba(60,30,30,${0.18 + los() * 0.2})`;
    c.fillRect(x + (i % 2 ? 0 : 2.4) + los(), y + i * 2, 2.4, 1.5);
  }
  c.fillStyle = "#6a4a42";
  c.fillRect(x - 0.8, y - 1.6, 7.6, 2);
  c.fillStyle = "#c7a088";
  c.fillRect(x - 0.8, y - 1.6, 7.6, 0.6);
  c.fillStyle = "#2a1a1e";
  c.fillRect(x + 1, y - 1.5, 4, 0.9);
}

// ---------------------------------------------------------------------------
// Dachy
// ---------------------------------------------------------------------------

export type Krycie = "strzecha" | "gont" | "mech";
const STRZECHA = ["#e0b765", "#c99a4a", "#b08238", "#edcb82", "#9b7030"];
const MECH = ["#9fa94e", "#7f9340", "#b59a4a", "#687d38", "#c0a75a"];
const GONT = ["#8a5a44", "#7a4c3c", "#9c6c4e", "#6b4138", "#a87a58"];

/**
 * Jedna połać dachu. Punkty: kalenica (dwa) i okap (dwa), w tej samej kolejności,
 * więc słoma i gonty zawsze biegną ze spadkiem, jakkolwiek połać jest obrócona.
 */
export function polac(
  c: C, los: Los, k0: Pkt, k1: Pkt, o1: Pkt, o0: Pkt, krycie: Krycie, swiatlo: number, snieg: boolean,
): void {
  const barwy = krycie === "gont" ? GONT : krycie === "mech" ? MECH : STRZECHA;
  const pkt = (u: number, v: number): Pkt => {
    const g: Pkt = [k0[0] + (k1[0] - k0[0]) * u, k0[1] + (k1[1] - k0[1]) * u];
    const d: Pkt = [o0[0] + (o1[0] - o0[0]) * u, o0[1] + (o1[1] - o0[1]) * u];
    return [g[0] + (d[0] - g[0]) * v, g[1] + (d[1] - g[1]) * v];
  };
  const dl = Math.max(Math.hypot(o1[0] - o0[0], o1[1] - o0[1]), Math.hypot(k1[0] - k0[0], k1[1] - k0[1]));
  const sp = Math.max(Math.hypot(o0[0] - k0[0], o0[1] - k0[1]), Math.hypot(o1[0] - k1[0], o1[1] - k1[1]));

  c.save();
  sciezka(c, [k0, k1, o1, o0]);
  c.fillStyle = ciemniej(barwy[2], 0.2);
  c.fill();
  c.clip();

  if (krycie === "gont") {
    const rzedy = Math.max(4, Math.round(sp / 3.4));
    for (let r = 0; r < rzedy; r++) {
      const ile = Math.round(dl / 3);
      for (let i = -1; i <= ile; i++) {
        const u = (i + (r % 2) * 0.5) / ile;
        const a = pkt(u, r / rzedy);
        const b = pkt(u + 1 / ile, r / rzedy);
        const d = pkt(u + 1 / ile, (r + 1.12) / rzedy);
        const e = pkt(u, (r + 1.12) / rzedy);
        const kol = mieszaj(barwy[Math.floor(los() * barwy.length)], "#c39a6b", los() * 0.25);
        wielokat(c, [a, b, d, e], kol);
        kreska(c, [e, d], ciemniej(kol, 0.6), 0.55);
        kreska(c, [b, d], ciemniej(kol, 0.5), 0.3);
      }
    }
  } else {
    const ile = Math.round((dl * sp) / 2.1);
    for (let i = 0; i < ile; i++) {
      const u = los();
      const v = los() * 1.02 - 0.05;
      const a = pkt(u, v);
      const b = pkt(u + (los() - 0.5) * 0.02, v + 0.1 + los() * 0.16);
      kreska(c, [a, b], barwy[Math.floor(los() * barwy.length)], 0.45 + los() * 0.55);
    }
    // Warstwy snopków: strzechę kładzie się od okapu, każda zachodzi na niższą.
    for (const v of [0.34, 0.66]) {
      const linia: Pkt[] = [];
      for (let u = 0; u <= 1.001; u += 0.04) linia.push(pkt(u, v + (los() - 0.5) * 0.035));
      kreska(c, linia, "rgba(72,42,24,.42)", 1.1);
      kreska(c, linia.map(([x, y]) => [x, y + 1] as Pkt), "rgba(255,232,170,.35)", 0.7);
    }
  }

  // Światło na połaci: jasna od słońca, ciemna z przeciwnej strony.
  const s = pkt(0.5, 0);
  const o = pkt(0.5, 1);
  c.fillStyle = przejscie(c, s, o, swiatlo > 0
    ? [`rgba(255,240,190,${0.3 * swiatlo})`, "rgba(255,230,170,0)", "rgba(40,20,40,.22)"]
    : [`rgba(30,18,48,${-0.35 * swiatlo})`, `rgba(30,18,48,${-0.55 * swiatlo})`]);
  c.fillRect(Math.min(k0[0], k1[0], o0[0], o1[0]) - 2, Math.min(k0[1], k1[1]) - 60, dl + 60, sp + 120);

  if (snieg) {
    const brzeg: Pkt[] = [k0, k1];
    for (let u = 1; u >= -0.001; u -= 0.05) {
      brzeg.push(pkt(u, 0.82 + Math.sin(u * 19 + k0[0]) * 0.07 + (los() - 0.5) * 0.07));
    }
    c.save();
    c.shadowColor = "rgba(40,50,96,.5)";
    c.shadowBlur = 5;
    c.shadowOffsetY = 4;
    wielokat(c, brzeg, przejscie(c, s, o, swiatlo > 0 ? ["#ffffff", "#eef4ff", "#cfdcf2"] : ["#d9e4f7", "#b9c9e6"]));
    c.restore();
    for (let i = 0; i < dl / 4; i++) {
      const p = pkt(los(), los() * 0.75);
      kolo(c, p[0], p[1], 1.8, 0.8, "rgba(255,255,255,.65)");
    }
  }
  c.restore();
}

/** Dach kalenicą do widza: przednia połać z okapem nad ścianą i śparogi na końcach. */
export function dachKalenicowy(
  c: C, los: Los, x: number, y: number, w: number, h: number, krycie: Krycie, snieg: boolean, wciecie = 0.13,
): void {
  const i = w * wciecie;
  const k0: Pkt = [x + i, y];
  const k1: Pkt = [x + w - i, y];
  const o0: Pkt = [x, y + h];
  const o1: Pkt = [x + w, y + h];
  // Grubość okapu.
  wielokat(c, [o0, o1, [o1[0] - 1, o1[1] + 2.6], [o0[0] + 1, o0[1] + 2.6]], krycie === "gont" ? "#3e2622" : "#6d4a24");
  polac(c, los, k0, k1, o1, o0, krycie, 1, snieg);
  if (krycie !== "gont") {
    for (let u = 0; u < w; u += 0.9) {
      kreska(c, [[x + u, y + h - 0.6], [x + u + (los() - 0.5), y + h + 1.4 + los() * 1.6]],
        snieg && los() < 0.3 ? "#dfe9f8" : STRZECHA[Math.floor(los() * 5)], 0.6);
    }
  }
  // Kalenica i skrzyżowane deski szczytowe.
  c.beginPath();
  c.roundRect(k0[0] - 1.5, y - 1.8, w - 2 * i + 3, 3.6, 1.8);
  c.fillStyle = snieg
    ? przejscie(c, [0, y - 2], [0, y + 2], ["#ffffff", "#cbd8ee"])
    : przejscie(c, [0, y - 2], [0, y + 2], krycie === "gont" ? ["#b0805c", "#5b382e"] : ["#eccb84", "#8a6230"]);
  c.fill();
  if (krycie !== "gont" && !snieg) {
    for (let u = k0[0] + 3; u < k1[0]; u += 5.5) {
      kreska(c, [[u - 1.4, y + 2.6], [u + 1.4, y - 2]], "#6d4728", 0.8);
      kreska(c, [[u + 1.4, y + 2.6], [u - 1.4, y - 2]], "#845a34", 0.8);
    }
  }
  sparogi(c, k0[0], y, snieg);
  sparogi(c, k1[0], y, snieg);
}

/** Śparogi: skrzyżowane końce desek szczytowych, wycięte jak końskie głowy. */
export function sparogi(c: C, x: number, y: number, snieg = false): void {
  for (const s of [-1, 1]) {
    kreska(c, [[x - s * 2.6, y + 3.2], [x + s * 2.8, y - 5]], "#5a3820", 1.5);
    kreska(c, [[x + s * 2.8, y - 5], [x + s * 4.6, y - 4.4]], "#5a3820", 1.3);
    kreska(c, [[x - s * 2.2, y + 2.4], [x + s * 2.6, y - 4.8]], "#a87644", 0.5);
    if (snieg) kreska(c, [[x + s * 2.4, y - 5.8], [x + s * 4.2, y - 5.2]], "#fff", 0.9);
  }
}

/** Dach szczytem do widza: dwie połacie uciekające w głąb i trójkąt szczytu. */
export function dachSzczytowy(
  c: C, los: Los, sx: number, yOkap: number, pol: number, wzn: number, gleb: number,
  krycie: Krycie, snieg: boolean, szczyt = "#a87848",
): void {
  const f: Pkt = [sx, yOkap - wzn];
  const t: Pkt = [sx, yOkap - wzn - gleb];
  const l: Pkt = [sx - pol, yOkap];
  const p: Pkt = [sx + pol, yOkap];
  polac(c, los, t, f, l, [l[0], l[1] - gleb], krycie, 1, snieg);
  polac(c, los, f, t, [p[0], p[1] - gleb], p, krycie, -1, snieg);
  const we = pol * 0.86;
  deski(c, los, [[sx, yOkap - wzn * 0.86], [sx + we, yOkap + 0.6], [sx - we, yOkap + 0.6]], szczyt, 3);
  c.save();
  sciezka(c, [[sx, yOkap - wzn * 0.86], [sx + we, yOkap + 0.6], [sx - we, yOkap + 0.6]]);
  c.clip();
  c.fillStyle = przejscie(c, [0, yOkap - wzn], [0, yOkap], ["rgba(28,16,40,.6)", "rgba(28,16,40,.08)"]);
  c.fillRect(sx - pol, yOkap - wzn, pol * 2, wzn + 2);
  c.restore();
  kreska(c, [t, f], snieg ? "#ffffff" : jasniej(krycie === "gont" ? "#9c6c4e" : "#d8ae60", 0.2), 1.6);
  for (const [b, k] of [[l, "#b98652"], [p, "#7c5432"]] as [Pkt, string][]) {
    kreska(c, [f, b], "#3c2418", 3);
    kreska(c, [f, b], snieg ? "#eef4ff" : k, 1.9);
  }
  sparogi(c, sx, f[1], snieg);
}

/** Zaspa przy ścianie. */
export function zaspa(c: C, los: Los, x: number, y: number, w: number): void {
  c.beginPath();
  c.moveTo(x, y + 2);
  for (let i = 0; i <= 8; i++) {
    c.quadraticCurveTo(x + (w * (i - 0.5)) / 8, y - 2.2 - los() * 1.6, x + (w * i) / 8, y - 0.6 - los());
  }
  c.lineTo(x + w, y + 2);
  c.closePath();
  c.fillStyle = przejscie(c, [0, y - 3], [0, y + 2], ["#ffffff", "#c8d6ee"]);
  c.fill();
}

// ---------------------------------------------------------------------------
// Sprzęty wokół domów
// ---------------------------------------------------------------------------

export function beczka(c: C, x: number, y: number, w = 6, h = 7.5): void {
  cienOwalny(c, x + w * 0.65, y + h - 0.5, w * 0.7, 1.7, 0.4);
  c.beginPath();
  c.moveTo(x + 0.7, y);
  c.quadraticCurveTo(x - 0.8, y + h / 2, x + 0.7, y + h);
  c.lineTo(x + w - 0.7, y + h);
  c.quadraticCurveTo(x + w + 0.8, y + h / 2, x + w - 0.7, y);
  c.closePath();
  c.fillStyle = przejscie(c, [x, 0], [x + w, 0], ["#8a5c34", "#c08a52", "#8a5c34", "#4f3120"]);
  c.fill();
  for (const v of [0.24, 0.74]) kreska(c, [[x, y + h * v], [x + w, y + h * v]], "#41343a", 0.9);
  kolo(c, x + w / 2, y, w / 2 - 0.6, 1.3, "#d6a266");
  kolo(c, x + w / 2, y + 0.1, w / 2 - 1.5, 0.8, "#6a4426");
}

export function worek(c: C, x: number, y: number, r = 3.4, kolor = "#cdb283"): void {
  cienOwalny(c, x + 1, y + r * 0.95, r * 1.1, 1.2, 0.35);
  kolo(c, x, y, r, r * 1.05, przejscie(c, [x - r, y - r], [x + r, y + r], [jasniej(kolor, 0.4), kolor, ciemniej(kolor, 0.35)]));
  wielokat(c, [[x - 1.2, y - r * 0.85], [x + 1.2, y - r * 0.85], [x + 1.9, y - r * 1.5], [x - 1.7, y - r * 1.45]], jasniej(kolor, 0.2));
  kreska(c, [[x - 1.2, y - r * 0.88], [x + 1.3, y - r * 0.88]], "#7a5634", 0.7);
}

/** Sterta okrąglaków widziana od czoła. */
export function stertaBali(c: C, los: Los, x: number, y: number, ile: number, r = 2.3): void {
  cienOwalny(c, x + ile * r + 1, y + 0.8, ile * r + 1.5, 1.8, 0.4);
  for (let rz = 0; rz < Math.min(3, ile); rz++) {
    for (let i = 0; i < ile - rz; i++) {
      const xc = x + r + i * r * 2 + rz * r;
      const yc = y - r - rz * r * 1.72;
      const k = mieszaj("#b07c48", "#8a5c34", los());
      kolo(c, xc, yc, r, r, ciemniej(k, 0.45));
      kolo(c, xc - 0.15, yc - 0.15, r * 0.84, r * 0.84, jasniej(k, 0.42));
      kolo(c, xc, yc, r * 0.5, r * 0.5, mieszaj(k, "#e8c288", 0.4));
      kolo(c, xc, yc, r * 0.2, r * 0.2, ciemniej(k, 0.2));
    }
  }
}

export function koszyk(c: C, los: Los, x: number, y: number, w: number, owoce: string[]): void {
  cienOwalny(c, x + w / 2 + 0.8, y + 4.4, w * 0.6, 1.2, 0.35);
  wielokat(c, [[x, y], [x + w, y], [x + w * 0.86, y + 4.6], [x + w * 0.14, y + 4.6]],
    przejscie(c, [x, 0], [x + w, 0], ["#d6a45e", "#a87438", "#6f4824"]));
  for (let i = 1; i < 4; i++) kreska(c, [[x + 0.4 * i, y + i * 1.15], [x + w - 0.4 * i, y + i * 1.15]], "rgba(70,38,18,.5)", 0.45);
  for (let i = 0; i < w * 1.8; i++) {
    const px = x + 0.9 + los() * (w - 1.8);
    const py = y - los() * 1.7;
    const k = owoce[Math.floor(los() * owoce.length)];
    kolo(c, px, py, 1.05, 1.05, k);
    kolo(c, px - 0.3, py - 0.35, 0.32, 0.32, "rgba(255,255,255,.7)");
  }
}

/** Płot pleciony z wikliny. */
export function plot(c: C, los: Los, x0: number, x1: number, y: number, snieg = false): void {
  cien(c, [[x0, y - 0.5], [x1, y - 0.5], [x1 + 3, y + 2], [x0 + 2, y + 2]], 1.4, 0.35);
  for (let r = 0; r < 4; r++) {
    const linia: Pkt[] = [];
    for (let x = x0; x <= x1; x += 2) linia.push([x, y - 1 - r * 1.35 + Math.sin((x - x0) * 0.8 + r * Math.PI) * 0.55]);
    kreska(c, linia, mieszaj("#8a6238", "#b58a54", los()), 1.15);
    kreska(c, linia.map(([a, b]) => [a, b - 0.3] as Pkt), "rgba(255,226,166,.35)", 0.35);
  }
  for (let x = x0; x <= x1 + 0.1; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 8))) {
    kreska(c, [[x, y + 0.4], [x + (los() - 0.5) * 0.6, y - 7.4]], "#5c3d22", 1.5);
    kreska(c, [[x - 0.3, y], [x - 0.3 + (los() - 0.5) * 0.4, y - 7]], "#a67a48", 0.5);
    if (snieg) kolo(c, x, y - 7.6, 1.3, 0.8, "#fff");
  }
}

export function kwiatki(c: C, los: Los, x: number, y: number, w: number, ile: number): void {
  const barwy = ["#f4e27a", "#ffffff", "#e8748a", "#8d9ae8", "#f2a65a"];
  for (let i = 0; i < ile; i++) {
    const px = x + los() * w;
    const py = y - los() * 1.6;
    kreska(c, [[px, py + 1.6], [px, py]], "#5d8a3c", 0.4);
    kolo(c, px, py, 0.8, 0.8, barwy[Math.floor(los() * barwy.length)]);
    kolo(c, px, py, 0.28, 0.28, "#fff3b0");
  }
}

export function ognisko(c: C, los: Los, x: number, y: number, r: number): void {
  for (let i = 0; i < 9; i++) {
    const k = (i / 9) * Math.PI * 2;
    kamien(c, los, x + Math.cos(k) * r, y + Math.sin(k) * r * 0.6, r * 0.24, r * 0.2);
  }
  kolo(c, x, y, r * 0.75, r * 0.45, "#3a2a26");
  for (const k of [0.3, 1.4, 2.4]) {
    const dx = Math.cos(k) * r * 0.62;
    const dy = Math.sin(k) * r * 0.34;
    kreska(c, [[x - dx, y + dy], [x + dx, y - dy]], "#5a3820", r * 0.16);
  }
  for (const [s, kol] of [[1, "#e8622a"], [0.68, "#ffb03a"], [0.38, "#fff0a8"]] as [number, string][]) {
    c.beginPath();
    c.moveTo(x - r * 0.42 * s, y + r * 0.05);
    c.quadraticCurveTo(x - r * 0.55 * s, y - r * 0.6 * s, x - r * 0.05, y - r * 1.5 * s);
    c.quadraticCurveTo(x + r * 0.12, y - r * 0.8 * s, x + r * 0.3 * s, y - r * 0.95 * s);
    c.quadraticCurveTo(x + r * 0.6 * s, y - r * 0.3 * s, x + r * 0.36 * s, y + r * 0.05);
    c.closePath();
    c.fillStyle = kol;
    c.fill();
  }
}
