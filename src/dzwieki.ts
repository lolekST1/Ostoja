/**
 * Ostoja — dźwięki.
 *
 * Wszystko składa przeglądarka z szumu i kilku tonów, więc nie ma ani jednego
 * pliku do pobrania. Przeglądarki pozwalają zagrać dopiero po pierwszym dotknięciu
 * strony i dlatego silnik budzi się przy nim, a nie przy starcie gry.
 */

import type { PoraRoku } from "./sim/typy.ts";

const KLUCZ = "ostoja:dzwieki";

export interface Tlo {
  pora: PoraRoku;
  /** Na pauzie milkną siekiery i młotki, zostaje sama przyroda. */
  czasPlynie: boolean;
  rabia: boolean;
  buduja: boolean;
}

export interface Dzwieki {
  /** Przełącza i zwraca, czy teraz gra. */
  przelacz: () => boolean;
  wlaczone: () => boolean;
  klik: () => void;
  postawiono: () => void;
  gotowe: () => void;
  awans: () => void;
  swieto: () => void;
}

const HZ = (poltony: number) => 220 * 2 ** (poltony / 12);

export function utworzDzwieki(tlo: () => Tlo): Dzwieki {
  let gra = localStorage.getItem(KLUCZ) !== "nie";
  let ctx: AudioContext | null = null;
  let glosnosc!: GainNode;
  let wiatr!: GainNode;
  let szum!: AudioBuffer;

  function obudz(): void {
    if (ctx) {
      if (ctx.state === "suspended" && !document.hidden) void ctx.resume();
      return;
    }
    ctx = new AudioContext();
    glosnosc = ctx.createGain();
    glosnosc.gain.value = gra ? 0.5 : 0;
    glosnosc.connect(ctx.destination);

    szum = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const d = szum.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Wiatr: szum przepuszczony przez filtr, który powoli faluje.
    const zrodlo = ctx.createBufferSource();
    zrodlo.buffer = szum;
    zrodlo.loop = true;
    const filtr = ctx.createBiquadFilter();
    filtr.type = "lowpass";
    filtr.frequency.value = 340;
    const fala = ctx.createOscillator();
    fala.frequency.value = 0.07;
    const sila = ctx.createGain();
    sila.gain.value = 170;
    fala.connect(sila).connect(filtr.frequency);
    wiatr = ctx.createGain();
    wiatr.gain.value = 0;
    zrodlo.connect(filtr).connect(wiatr).connect(glosnosc);
    zrodlo.start();
    fala.start();
    przyroda();
    praca();
  }

  function ton(hz: number, kiedy: number, trwa: number, moc: number, rodzaj: OscillatorType = "sine", doHz = hz): void {
    const o = ctx!.createOscillator();
    const g = ctx!.createGain();
    o.type = rodzaj;
    o.frequency.setValueAtTime(hz, kiedy);
    o.frequency.exponentialRampToValueAtTime(doHz, kiedy + trwa);
    g.gain.setValueAtTime(0.0001, kiedy);
    g.gain.exponentialRampToValueAtTime(moc, kiedy + Math.min(0.015, trwa * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, kiedy + trwa);
    o.connect(g).connect(glosnosc);
    o.start(kiedy);
    o.stop(kiedy + trwa + 0.02);
  }

  function stuk(kiedy: number, hz: number, moc: number): void {
    const z = ctx!.createBufferSource();
    z.buffer = szum;
    const f = ctx!.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = hz;
    f.Q.value = 5;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(moc, kiedy);
    g.gain.exponentialRampToValueAtTime(0.0001, kiedy + 0.09);
    z.connect(f).connect(g).connect(glosnosc);
    z.start(kiedy, Math.random() * 3, 0.12);
    ton(hz * 0.35, kiedy, 0.08, moc * 0.4, "triangle", hz * 0.2);
  }

  /** Ptaki wiosną i latem, świerszcze latem, a zimą sam wiatr, za to mocniejszy. */
  function przyroda(): void {
    const { pora } = tlo();
    const t = ctx!.currentTime;
    wiatr.gain.setTargetAtTime({ wiosna: 0.09, lato: 0.06, jesien: 0.15, zima: 0.2 }[pora], t, 1.5);
    if (gra && !document.hidden) {
      if (pora === "wiosna" || (pora === "lato" && Math.random() < 0.55)) {
        const baza = 2100 + Math.random() * 1700;
        const ile = 2 + Math.floor(Math.random() * 4);
        for (let i = 0; i < ile; i++) {
          ton(baza * (1 + Math.random() * 0.16), t + i * (0.11 + Math.random() * 0.05), 0.09, 0.035, "sine", baza * (0.8 + Math.random() * 0.55));
        }
      } else if (pora === "lato") {
        for (let i = 0; i < 14; i++) ton(4300, t + i * 0.055, 0.03, 0.009);
      } else if (pora === "jesien" && Math.random() < 0.3) {
        for (let i = 0; i < 3; i++) ton(620, t + i * 0.34, 0.22, 0.03, "sawtooth", 470);
      }
    }
    setTimeout(przyroda, 1600 + Math.random() * 4200);
  }

  function praca(): void {
    const { czasPlynie, rabia, buduja } = tlo();
    if (gra && czasPlynie && !document.hidden) {
      const t = ctx!.currentTime;
      if (rabia && Math.random() < 0.6) for (let i = 0; i < 3; i++) stuk(t + i * 0.62, 620, 0.12);
      if (buduja) for (let i = 0; i < 4; i++) stuk(t + 0.3 + i * 0.27, 1250 + Math.random() * 120, 0.09);
    }
    setTimeout(praca, 3400 + Math.random() * 3000);
  }

  /** Krótka melodia, jakby ktoś trącił struny gęśli. */
  function melodia(nuty: number[], odstep: number, moc: number): void {
    if (!ctx || !gra) return;
    nuty.forEach((n, i) => {
      const t = ctx!.currentTime + i * odstep;
      ton(HZ(n), t, 1.1, moc, "triangle");
      ton(HZ(n + 12), t, 0.6, moc * 0.3);
    });
  }

  window.addEventListener("pointerdown", obudz);
  window.addEventListener("keydown", obudz);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void ctx?.suspend();
    else void ctx?.resume();
  });

  return {
    przelacz() {
      gra = !gra;
      try {
        localStorage.setItem(KLUCZ, gra ? "tak" : "nie");
      } catch {
        // Tryb prywatny: wybór przepadnie po zamknięciu karty i tyle.
      }
      if (ctx) glosnosc.gain.setTargetAtTime(gra ? 0.5 : 0, ctx.currentTime, 0.05);
      return gra;
    },
    wlaczone: () => gra,
    klik: () => void (ctx && gra && stuk(ctx.currentTime, 900, 0.1)),
    postawiono() {
      if (!ctx || !gra) return;
      stuk(ctx.currentTime, 300, 0.3);
      stuk(ctx.currentTime + 0.12, 420, 0.2);
    },
    gotowe: () => melodia([12, 16, 19], 0.11, 0.1),
    awans: () => melodia([7, 12, 16, 19, 24, 19, 24], 0.15, 0.13),
    swieto: () => melodia([12, 14, 16, 12, 19, 16, 14, 12], 0.19, 0.11),
  };
}
