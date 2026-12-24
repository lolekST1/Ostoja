/**
 * Ostoja — scena Phasera.
 *
 * Rysuje wyłącznie świat: mapę, budynki i ludzi. Pasek surowców, menu budowy,
 * panele i Kodeks są w DOM (zasada 4), więc tu nie ma ani jednego napisu —
 * kliknięcie w kafelek leci na zewnątrz przez `naKlikniecieKafelka` i to
 * interfejs decyduje, co z nim zrobić.
 *
 * Scena nigdy nie zmienia stanu gry. Czyta go przez `wejscie.stan()` i rysuje.
 *
 * Podział: `teren.ts` maluje grunt, `atlas.ts` przygotowuje rysunki, `nastroj.ts`
 * dba o pogodę i dym, a tutaj zostaje ustawianie tego wszystkiego na mapie.
 */

import Phaser from "phaser";

import type { Dane } from "../sim/budynki.ts";
import { pole as polePo } from "../sim/budynki.ts";
import type {
  Budynek, KonfiguracjaMapy, Mieszkaniec, PoraRoku, Punkt, StanGry, TypBudynku,
} from "../sim/typy.ts";
import { DREWNA_Z_DRZEWA } from "../sim/typy.ts";
import { indeks } from "../sim/mapa.ts";
import { WIEK_DOROSLOSCI } from "../sim/osada.ts";
import type { Atlas } from "./atlas.ts";
import { SKALA, WARIANTOW_CHATY, kluczBudynku, zbudujAtlas } from "./atlas.ts";
import { OS_MLYNA } from "./budynki.ts";
import { Nastroj } from "./nastroj.ts";
import type { Rola } from "./postacie.ts";
import { ROLA_W, czyKobieta } from "./postacie.ts";
import type { Drobiazg } from "./przyroda.ts";
import { WARIANTOW, ZIMUJE } from "./przyroda.ts";
import { OBRZEZE, Teren } from "./teren.ts";

export const ROZMIAR_KAFELKA = 32;
const K = ROZMIAR_KAFELKA;

/** Przybliżenie na starcie i jego granica, w pikselach ekranu na piksel świata. */
const ZBLIZENIE_START = 1.5;
const ZBLIZENIE_MAKS = 3.2;

/** Kolejność warstw. Wszystko, co stoi na ziemi, układa się po swoim `y`. */
const PLASKO = -5000;
const NA_ZIEMI = -4000;
const NAD = 100000;

/**
 * Gdzie człowiek jest w ułamku `postep` dzisiejszego dnia.
 *
 * Idzie po zapisanej trasie ze stałą prędkością: kroki na ukos są dłuższe niż
 * proste, więc czas dzieli się po rzeczywistej długości odcinków, a nie po ich
 * liczbie. Inaczej chód gubiłby rytm na każdym zakręcie.
 */
function pozycjaNaTrasie(m: Mieszkaniec, postep: number): Punkt {
  const trasa = m.trasa;
  if (!trasa || trasa.length < 2) return { x: m.x, y: m.y };

  const dlugosci: number[] = [];
  let calosc = 0;
  for (let i = 1; i < trasa.length; i++) {
    const d = Math.hypot(trasa[i].x - trasa[i - 1].x, trasa[i].y - trasa[i - 1].y);
    dlugosci.push(d);
    calosc += d;
  }
  if (calosc === 0) return { x: m.x, y: m.y };

  let zostalo = Math.max(0, Math.min(1, postep)) * calosc;
  for (let i = 0; i < dlugosci.length; i++) {
    if (zostalo <= dlugosci[i]) {
      const t = dlugosci[i] === 0 ? 0 : zostalo / dlugosci[i];
      return {
        x: trasa[i].x + (trasa[i + 1].x - trasa[i].x) * t,
        y: trasa[i].y + (trasa[i + 1].y - trasa[i].y) * t,
      };
    }
    zostalo -= dlugosci[i];
  }
  return trasa[trasa.length - 1];
}

/** Stały „los” kafelka: to samo miejsce wygląda tak samo po każdym wczytaniu. */
function szum(x: number, y: number, ktory: number): number {
  let h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(ktory + 7, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Podgląd stawiania: wolno / wolno, ale pójdzie las pod topór / nie wolno. */
const BARWA_MOZNA = 0x8df08a;
const BARWA_KARCZOWANIE = 0xffc04a;
const BARWA_NIE_MOZNA = 0xff6a5e;
const BARWA_ZAZNACZENIA = 0xfff3c4;

export interface WejscieSceny {
  dane: Dane;
  /** Do gęstości rysowanego złoża — scena musi wiedzieć, ile znaczy „pełne". */
  konfigMapy: () => KonfiguracjaMapy;
  /** Getter, nie wartość — stan podmienia się przy wczytaniu zapisu. */
  stan: () => StanGry;
  naKlikniecieKafelka: (kafelek: Punkt, scena: ScenaGry, dotyk: boolean) => void;
  naRuchWskaznika: (kafelek: Punkt, scena: ScenaGry) => void;
  /** Prawy przycisk to zawsze „odwołaj to, co robię". */
  naOdwolanie: (scena: ScenaGry) => void;
  gotowe: (scena: ScenaGry) => void;
  /**
   * Ile dnia już minęło, 0–1. Ludzie idą swoją dzienną trasą dokładnie w tym
   * tempie, więc na pauzie zatrzymują się w pół kroku, a przy 4× biegną.
   */
  postepDnia: () => number;
  /** Ile pikseli CSS z każdej strony zasłaniają panele. */
  zaslona: () => { lewo: number; prawo: number; gora: number; dol: number };
}

/** Jedna rzecz stojąca na kafelku: drzewo, kamień, kępa trawy. */
interface Rzecz {
  obraz: Phaser.GameObjects.Image;
  /** Nazwa rysunku bez pory roku. */
  rysunek: string;
  zimuje: boolean;
  chwieje: boolean;
}
interface NaKafelku {
  podpis: string;
  rzeczy: Rzecz[];
  widac: boolean;
  zasob: number;
}

interface Bryla {
  obraz: Phaser.GameObjects.Image;
  rysunek: string;
  dodatki: Phaser.GameObjects.Image[];
  /** Tylko na placu budowy. */
  pasek?: Phaser.GameObjects.Graphics;
  znak?: Phaser.GameObjects.Image;
  gotowy: boolean;
}

interface Ludek {
  obraz: Phaser.GameObjects.Image;
  rysunek: string;
}

export class ScenaGry extends Phaser.Scene {
  private wejscie: WejscieSceny;
  private atlas!: Atlas;
  private teren!: Teren;
  private nastroj!: Nastroj;

  private kafelki: NaKafelku[] = [];
  private wydeptane = new Float32Array(0);
  private ostatniDzien = "";
  private pora: PoraRoku = "wiosna";
  /** Rzeczy, które czekają na zmianę szaty. Idą partiami, nie w jednej klatce. */
  private doPrzebrania: Rzecz[] = [];

  private bryly = new Map<string, Bryla>();
  private ludki = new Map<string, Ludek>();
  private sciezka!: Phaser.GameObjects.Graphics;
  private zaznaczenie!: Phaser.GameObjects.Graphics;
  private podklad!: Phaser.GameObjects.Graphics;
  private duchBudynku!: Phaser.GameObjects.Image;
  private leszyZly = false;

  /** Skąd zaczęło się wciśnięcie — do odróżnienia kliknięcia od przeciągania. */
  private wcisnietyW: Punkt | null = null;
  private przeciagano = false;
  private rozstaw = 0;

  constructor(wejscie: WejscieSceny) {
    super("gra");
    this.wejscie = wejscie;
  }

  create(): void {
    const stan = this.wejscie.stan();
    this.pora = stan.czas.pora;
    this.atlas = zbudujAtlas(this, this.wejscie.dane);
    this.teren = new Teren(this, stan.mapa, this.pora);

    this.podklad = this.add.graphics().setDepth(NA_ZIEMI + 1);
    this.sciezka = this.add.graphics().setDepth(NA_ZIEMI + 2);
    this.zaznaczenie = this.add.graphics().setDepth(NA_ZIEMI + 3);
    this.duchBudynku = this.obraz(kluczBudynku("chata", "lato", 0), 0, 0).setDepth(NAD).setVisible(false);
    this.nastroj = new Nastroj(this, (n, x, y) => this.obraz(n, x, y));

    this.ustawSterowanieKamera();
    // Po obrocie tabletu gracz ma patrzeć na to samo miejsce, a kamera trzyma róg.
    this.scale.on("resize", (rozmiar: Phaser.Structs.Size, _b: unknown, _s: unknown, szer: number, wys: number) => {
      this.cameras.main.scrollX += (szer - rozmiar.width) / 2;
      this.cameras.main.scrollY += (wys - rozmiar.height) / 2;
      this.pilnujZblizenia();
    });
    this.odswiez();
    this.wejscie.gotowe(this);
  }

  /** Obrazek z arkusza, zaczepiony tam, gdzie rysunek dotyka ziemi. */
  private obraz(nazwa: string, x: number, y: number): Phaser.GameObjects.Image {
    const k = this.atlas.get(nazwa)!;
    return this.add.image(x, y, k.tekstura, nazwa).setOrigin(k.kx, k.ky).setScale(1 / SKALA);
  }

  private podmien(obraz: Phaser.GameObjects.Image, nazwa: string): void {
    const k = this.atlas.get(nazwa)!;
    obraz.setTexture(k.tekstura, nazwa).setOrigin(k.kx, k.ky);
  }

  // -------------------------------------------------------------------------
  // Rysowanie
  // -------------------------------------------------------------------------

  /** Przerysowuje wszystko od zera. Wołane po wczytaniu zapisu i nowej osadzie. */
  odswiez(): void {
    // Nowa osada albo wczytany zapis to inne budynki i inni ludzie pod tymi
    // samymi identyfikatorami — pule trzeba opróżnić, nie dosztukować.
    for (const id of [...this.bryly.keys()]) this.usunBryle(id);
    for (const { obraz } of this.ludki.values()) obraz.destroy();
    this.ludki.clear();
    for (const k of this.kafelki) for (const r of k.rzeczy) r.obraz.destroy();
    this.kafelki = [];
    this.doPrzebrania = [];

    const { mapa, czas } = this.wejscie.stan();
    this.wydeptane = new Float32Array(mapa.kafelki.length);
    this.ostatniDzien = "";
    this.pora = czas.pora;
    this.nastroj.zgasOgnisko();
    this.teren.ustawPore(this.pora, true);
    this.nastroj.ustawPore(this.pora);

    this.przerysujTeren();
    this.przerysujBudynki();
    this.sciezka.clear();
    this.zaznaczenie.clear();
    this.pokazPodklad(null, null, false);

    // Widok zaczyna się przybliżony na osadzie, a nie na środku mapy: gracz ma
    // najpierw zobaczyć swoje chaty, a dopiero potem odkrywać okolicę kółkiem.
    const srodek = mapa.start ?? { x: mapa.szerokosc / 2, y: mapa.wysokosc / 2 };
    this.cameras.main.setBounds(
      -OBRZEZE * K,
      -OBRZEZE * K,
      (mapa.szerokosc + OBRZEZE * 2) * K,
      (mapa.wysokosc + OBRZEZE * 2) * K,
    );
    this.cameras.main.setZoom(ZBLIZENIE_START * this.gestosc());
    this.pilnujZblizenia();
    const cel = this.srodekWidoku((srodek.x + 0.5) * K, (srodek.y + 0.5) * K);
    this.cameras.main.centerOn(cel.x, cel.y);
  }

  /**
   * Dogrywa zmiany na mapie. Kafelek ma podpis z tego, co na nim widać, więc
   * ścięte drzewo wymienia rzeczy na jednym kafelku, a nie na tysiącu sześciuset.
   */
  przerysujTeren(): void {
    const { mapa } = this.wejscie.stan();
    const glina = this.wejscie.konfigMapy().glinaZasob;
    this.teren.wpisz(mapa, this.wydeptane, glina, DREWNA_Z_DRZEWA);

    const od = -OBRZEZE;
    let nr = 0;
    for (let y = od; y < mapa.wysokosc + OBRZEZE; y++) {
      for (let x = od; x < mapa.szerokosc + OBRZEZE; x++, nr++) {
        const mx = Math.max(0, Math.min(mapa.szerokosc - 1, x));
        const my = Math.max(0, Math.min(mapa.wysokosc - 1, y));
        const naMapie = mx === x && my === y;
        const k = mapa.kafelki[indeks(mapa, mx, my)];
        const zajety = naMapie && k.zajetyPrzez !== null;
        const stare = this.kafelki[nr] as NaKafelku | undefined;

        let ile = 0;
        let maks = 0;
        if (k.teren === "las") {
          maks = szum(x, y, 0) < 0.55 ? 2 : 3;
          ile = naMapie ? Math.ceil(Math.min(1, k.zasob / DREWNA_Z_DRZEWA) * maks) : maks;
        } else if (k.teren === "glina") {
          ile = Math.ceil(Math.min(1, k.zasob / glina) * 3);
        }
        const podpis = `${k.teren}${ile}${zajety}`;
        if (stare?.podpis === podpis) {
          stare.zasob = k.zasob;
          continue;
        }

        // Las, w którym zasobu przybywa, odrasta: stoją w nim sadzonki, a nie pniaki.
        const odrasta = stare !== undefined && k.zasob >= stare.zasob;
        for (const r of stare?.rzeczy ?? []) r.obraz.destroy();
        const rzeczy = zajety ? [] : this.obsadz(x, y, k.teren, ile, maks, odrasta, naMapie);
        this.kafelki[nr] = { podpis, rzeczy, widac: true, zasob: k.zasob };
      }
    }
    this.nastroj.ogniki(this.leszyZly ? this.miejscaLeszego() : []);
  }

  /** Rozstawia drzewa, skały i drobiazgi na jednym kafelku. */
  private obsadz(
    x: number, y: number, teren: string, ile: number, maks: number, odrasta: boolean, naMapie: boolean,
  ): Rzecz[] {
    const rzeczy: Rzecz[] = [];
    const los = (n: number) => szum(x, y, n);
    const postaw = (rysunek: string, dx: number, dy: number, skala = 1, chwieje = false, zimuje = true): void => {
      const obraz = this.obraz(`${rysunek}_${this.pora}`, (x + dx) * K, (y + dy) * K);
      obraz.setDepth(obraz.y).setScale((skala / SKALA) * (los(99) < 0.5 ? -1 : 1), skala / SKALA);
      obraz.setVisible(zimuje || this.pora !== "zima");
      if (!naMapie) {
        // Krajobraz za krawędzią ciemnieje razem z gruntem.
        const { mapa } = this.wejscie.stan();
        const dal = Math.max(-x, -y, x - mapa.szerokosc + 1, y - mapa.wysokosc + 1);
        const j = Math.round(255 * Math.max(0.14, 1 - dal / 7.5));
        obraz.setTint(Phaser.Display.Color.GetColor(j, j, Math.min(255, j + 8)));
      }
      rzeczy.push({ obraz, rysunek, zimuje, chwieje });
    };
    const drobiazg = (co: Drobiazg, n: number): void =>
      postaw(co, 0.2 + los(n) * 0.6, 0.35 + los(n + 1) * 0.55, 0.85 + los(n + 2) * 0.3, co === "trzcina", ZIMUJE.includes(co));

    if (teren === "las") {
      // Gatunek zależy od okolicy, więc rosną całe świerczyny i dąbrowy.
      const okolica = Math.sin(x * 0.31 + y * 0.12) + Math.cos(y * 0.27 - x * 0.09);
      const miejsca = maks === 2
        ? [[0.28, 0.5], [0.76, 0.86]]
        : [[0.22, 0.42], [0.78, 0.56], [0.48, 0.94]];
      miejsca.forEach(([mx, my], i) => {
        const dx = mx + (los(10 + i) - 0.5) * 0.24;
        const dy = my + (los(20 + i) - 0.5) * 0.16;
        if (i >= ile) {
          postaw(odrasta ? "sadzonka" : `pniak${Math.floor(los(30 + i) * 3)}`, dx, dy);
          return;
        }
        const r = los(40 + i);
        const gatunek = r < 0.14 ? "brzoza" : okolica + (r - 0.5) * 1.3 > 0 ? "swierk" : "dab";
        postaw(`${gatunek}${Math.floor(los(50 + i) * WARIANTOW)}`, dx, dy, 0.84 + los(60 + i) * 0.3, true);
      });
      const r = los(70);
      if (r < 0.12) drobiazg("paproc", 71);
      else if (r < 0.18) drobiazg("grzyby", 71);
      else if (r < 0.26) drobiazg("jagody", 71);
    } else if (teren === "skala") {
      postaw(`skala${Math.floor(los(1) * 3)}`, 0.5 + (los(2) - 0.5) * 0.3, 0.86 + (los(3) - 0.5) * 0.14, 0.84 + los(4) * 0.42);
    } else if (teren === "glina") {
      if (ile > 0) postaw(`glina${ile - 1}`, 0.5, 0.62, 0.95);
    } else if (teren === "laka") {
      const r = los(1);
      if (r < 0.2) drobiazg("trawa", 2);
      else if (r < 0.29) drobiazg("kwiaty", 2);
      else if (r < 0.315) drobiazg("krzak", 2);
      else if (r < 0.34) drobiazg("kamyki", 2);
    } else if (teren === "ziemia") {
      if (los(1) < 0.16) drobiazg("kamyki", 2);
    } else if (teren === "woda" && naMapie) {
      const { mapa } = this.wejscie.stan();
      const brzeg = ([[0, -1], [0, 1], [-1, 0], [1, 0]] as const).find(([ex, ey]) => {
        const xx = x + ex;
        const yy = y + ey;
        return xx >= 0 && yy >= 0 && xx < mapa.szerokosc && yy < mapa.wysokosc
          && mapa.kafelki[indeks(mapa, xx, yy)].teren !== "woda";
      });
      if (brzeg && los(1) < 0.3) postaw("trzcina", 0.5 + brzeg[0] * 0.34, 0.6 + brzeg[1] * 0.3, 0.9 + los(3) * 0.3, true);
      else if (!brzeg && los(1) < 0.09) drobiazg("grazele", 2);
    }
    return rzeczy;
  }

  /** Nowa pora roku: grunt przechodzi płynnie, a drzewa przebierają się partiami. */
  pokazPore(pora: PoraRoku): void {
    if (pora === this.pora) return;
    this.pora = pora;
    this.teren.ustawPore(pora, false);
    this.nastroj.ustawPore(pora);
    this.doPrzebrania = Phaser.Utils.Array.Shuffle(this.kafelki.flatMap((k) => k.rzeczy));
  }

  private przebieraj(): void {
    for (let i = 0; i < 40 && this.doPrzebrania.length > 0; i++) {
      const r = this.doPrzebrania.pop()!;
      if (!r.obraz.active) continue; // w międzyczasie ścięte
      this.podmien(r.obraz, `${r.rysunek}_${this.pora}`);
      if (!r.zimuje) r.obraz.setVisible(this.pora !== "zima");
    }
  }

  /**
   * Gniew leszego: zielone ogniki między drzewami.
   *
   * Ducha nie rysujemy (sekcja 9 dokumentu) — rysujemy skutek. Puls jest wolny
   * i miękki, bo to ma niepokoić, a nie migać dziecku przed oczami.
   */
  pokazLeszego(zly: boolean): void {
    if (zly === this.leszyZly) return;
    this.leszyZly = zly;
    this.nastroj.ogniki(zly ? this.miejscaLeszego() : []);
  }

  private miejscaLeszego(): Punkt[] {
    const { mapa } = this.wejscie.stan();
    const miejsca: Punkt[] = [];
    mapa.kafelki.forEach((k, i) => {
      const x = i % mapa.szerokosc;
      const y = Math.floor(i / mapa.szerokosc);
      if (k.teren === "las" && k.zasob > 0 && szum(x, y, 5) < 0.28) {
        miejsca.push({ x: (x + 0.5) * K, y: (y + 0.4) * K });
      }
    });
    return miejsca;
  }

  /**
   * Domowik podebrał z magazynu. Duch niewidzialny, więc widać tylko drgnienie
   * budynku — reszta idzie w interfejs, gdzie znikają liczby.
   */
  mrugnijMagazynem(): void {
    for (const b of this.wejscie.stan().budynki) {
      if ((b.typ !== "magazyn" && b.typ !== "kapliczka") || !b.wybudowany) continue;
      const obraz = this.bryly.get(b.id)?.obraz;
      if (!obraz) continue;
      this.tweens.add({
        targets: obraz,
        x: { from: obraz.x - 1.6, to: obraz.x + 1.6 },
        duration: 70,
        yoyo: true,
        repeat: 3,
        onComplete: () => obraz.setX(b.x * K),
      });
    }
  }

  // -------------------------------------------------------------------------
  // Budynki
  // -------------------------------------------------------------------------

  private usunBryle(id: string): void {
    const b = this.bryly.get(id);
    if (!b) return;
    for (const o of [b.obraz, ...b.dodatki, b.pasek, b.znak]) o?.destroy();
    this.nastroj.zgasKomin(id);
    this.bryly.delete(id);
  }

  przerysujBudynki(): void {
    const stan = this.wejscie.stan();
    this.zapamietajSciezki(stan);

    const zyje = new Map(stan.budynki.map((b) => [b.id, b]));
    for (const [id, bryla] of [...this.bryly]) {
      const b = zyje.get(id);
      if (!b || b.wybudowany !== bryla.gotowy) {
        this.usunBryle(id);
        // Rozebrany budynek oddaje łąkę, a skończony przestaje być placem.
        if (b?.wybudowany) this.nastroj.kurz(b, this.wejscie.dane.budynki[b.typ]);
      }
    }

    for (const b of stan.budynki) {
      const def = this.wejscie.dane.budynki[b.typ];
      const wariant = b.typ === "chata" ? Math.floor(szum(b.x, b.y, 3) * WARIANTOW_CHATY) : 0;
      const rysunek = kluczBudynku(b.typ, this.pora, wariant);

      let bryla = this.bryly.get(b.id);
      if (!bryla) {
        bryla = this.postawBryle(b, rysunek);
        this.bryly.set(b.id, bryla);
      }
      if (bryla.rysunek !== rysunek) {
        this.podmien(bryla.obraz, rysunek);
        bryla.rysunek = rysunek;
      }

      if (!b.wybudowany) {
        this.rysujPostep(b, bryla);
        continue;
      }

      // Budynek wstrzymany albo zablokowany przez leszego ma być widoczny
      // z lotu ptaka, bez klikania w niego.
      const przygaszony = b.wstrzymany || b.zablokowanyPrzez !== null;
      for (const o of [bryla.obraz, ...bryla.dodatki]) {
        o.setTint(b.zablokowanyPrzez ? 0x9fcf9f : przygaszony ? 0xa8a29e : 0xffffff);
      }
      const znak = b.zablokowanyPrzez
        ? "znak_leszy"
        : b.wstrzymany
          ? "znak_pauza"
          : b.brakZasobu
            ? "znak_brak"
            : null;
      if (bryla.znak && bryla.znak.frame.name !== znak) {
        bryla.znak.destroy();
        bryla.znak = undefined;
      }
      if (znak && !bryla.znak) {
        bryla.znak = this.obraz(znak, (b.x + def.szerokosc / 2) * K, (b.y + (def.wysokosc > 3 ? 1.6 : 0.1)) * K);
        bryla.znak.setDepth(NAD - 10);
      }

      const pracuje = !przygaszony && !b.brakZasobu && (b.typ === "chata" || b.pracownicy.length > 0);
      this.nastroj.komin(b, pracuje);
    }
  }

  private postawBryle(b: Budynek, rysunek: string): Bryla {
    const def = this.wejscie.dane.budynki[b.typ];
    const x = b.x * K;
    const y = b.y * K;
    const dol = y + def.wysokosc * K;
    const obraz = this.obraz(rysunek, x, y);
    // Pole i dół z gliną leżą płasko: ludzie chodzą po nich, a nie za nimi.
    obraz.setDepth(b.typ === "pole" || b.typ === "glinianka" ? PLASKO + b.y : dol - 6);
    const dodatki: Phaser.GameObjects.Image[] = [];

    if (!b.wybudowany) {
      const rozmiar = `${def.szerokosc}x${def.wysokosc}`;
      dodatki.push(
        this.obraz(`plac_${rozmiar}`, x, y).setDepth(PLASKO - 1),
        this.obraz(`rusztowanie_${rozmiar}`, x, y).setDepth(dol - 5),
      );
    } else if (b.typ === "mlyn") {
      // Młyn ma się kręcić, bo to budynek, po którym z daleka widać, że osada pracuje.
      dodatki.push(this.obraz("skrzydla", x + OS_MLYNA[0], y + OS_MLYNA[1]).setDepth(dol - 5));
    }
    return {
      obraz,
      rysunek,
      dodatki,
      gotowy: b.wybudowany,
      pasek: b.wybudowany ? undefined : this.add.graphics().setDepth(NAD - 20),
    };
  }

  /** Dom rośnie od ziemi za rusztowaniem, a pasek mówi, jak daleko zaszło. */
  private rysujPostep(b: Budynek, bryla: Bryla): void {
    const def = this.wejscie.dane.budynki[b.typ];
    const postep = Math.min(1, b.postep);
    const { width, height } = bryla.obraz.frame;
    // Na dole rysunku jest margines na cień, więc zero postępu to nie zero pikseli.
    const odkryte = postep === 0 ? 0 : height * (0.08 + 0.92 * postep);
    bryla.obraz.setCrop(0, height - odkryte, width, odkryte);

    const szer = def.szerokosc * K - 10;
    const x = b.x * K + 5;
    const y = (b.y + def.wysokosc) * K + 3;
    const g = bryla.pasek!;
    g.clear();
    g.fillStyle(0x2c1b12, 0.9).fillRoundedRect(x - 1.5, y - 1.5, szer + 3, 8, 4);
    if (postep > 0) g.fillStyle(0xf5c352, 1).fillRoundedRect(x, y, Math.max(5, szer * postep), 5, 2.5);
    if (postep > 0) g.fillStyle(0xfff0b8, 0.7).fillRoundedRect(x + 1.5, y + 0.8, Math.max(2, szer * postep - 3), 1.4, 0.7);
  }

  /**
   * Trawa wydeptuje się tam, gdzie ludzie chodzą naprawdę: raz na dzień każda
   * trasa dokłada się do kafelków, a nieużywane ścieżki powoli zarastają.
   */
  private zapamietajSciezki(stan: StanGry): void {
    const dzis = `${stan.czas.rok}/${stan.czas.dzien}`;
    const swieze = this.ostatniDzien === "";
    if (dzis === this.ostatniDzien) return;
    this.ostatniDzien = dzis;
    const { mapa } = stan;
    const depcz = (x: number, y: number, ile: number): void => {
      if (x < 0 || y < 0 || x >= mapa.szerokosc || y >= mapa.wysokosc) return;
      const i = indeks(mapa, x, y);
      if (mapa.kafelki[i].teren !== "woda") this.wydeptane[i] = Math.min(1, this.wydeptane[i] + ile);
    };
    for (let i = 0; i < this.wydeptane.length; i++) this.wydeptane[i] *= 0.985;
    for (const m of stan.mieszkancy) for (const p of m.trasa ?? []) depcz(Math.round(p.x), Math.round(p.y), 0.05);
    for (const b of stan.budynki) {
      const def = this.wejscie.dane.budynki[b.typ];
      if (b.typ === "pole") continue;
      for (let dx = 0; dx < def.szerokosc; dx++) {
        depcz(b.x + dx, b.y + def.wysokosc - 1, swieze ? 0.75 : 0.05);
        depcz(b.x + dx, b.y + def.wysokosc, swieze ? 0.5 : 0.03);
      }
    }
    this.teren.wpisz(mapa, this.wydeptane, this.wejscie.konfigMapy().glinaZasob, DREWNA_Z_DRZEWA);
  }

  // -------------------------------------------------------------------------
  // Ludzie
  // -------------------------------------------------------------------------

  /**
   * Ludzie rysują się co klatkę, bo tylko oni ruszają się częściej niż raz na
   * dzień. Symulacja przestawia człowieka raz na dzień o kilka kafelków
   * i zostawia w `m.trasa` drogę, a scena prowadzi go tą samą drogą, kafelek po
   * kafelku. Prosta między punktami przecinałaby rzeki i skały na wylot.
   */
  private przerysujLudzi(): void {
    const stan = this.wejscie.stan();
    const postep = this.wejscie.postepDnia();
    const zyje = new Set<string>();

    // Rozsunięcie: pod jednym dachem mieszka do sześciu osób, a bez tego widać
    // jedną i osada wygląda na wymarłą. Numerujemy po pozycji z symulacji, nie
    // po rysowanej, żeby ludzie nie przeskakiwali miejscami w trakcie marszu.
    const naKafelku = new Map<number, number>();
    const budynkiPo = new Map(stan.budynki.map((b) => [b.id, b]));
    const krok = 1 + (Math.floor(this.time.now / (190 / Math.max(1, stan.predkosc))) % 2);

    for (const m of stan.mieszkancy) {
      if (m.naWyprawie) continue;
      zyje.add(m.id);
      const p = pozycjaNaTrasie(m, postep);

      const klucz = Math.round(m.y) * 1000 + Math.round(m.x);
      const ktory = naKafelku.get(klucz) ?? 0;
      naKafelku.set(klucz, ktory + 1);
      // Szereg przed drzwiami, na przemian w lewo i w prawo, w dwóch rzędach.
      const bok = Math.ceil(ktory / 2) * (ktory % 2 ? 1 : -1);
      const x = (p.x + 0.5) * K + bok * 9;
      const y = (p.y + 0.5) * K + 15 + (ktory % 3) * 3.4;

      const praca = m.miejscePracy ? budynkiPo.get(m.miejscePracy) : undefined;
      const rola: Rola = !praca ? "wolny" : praca.wybudowany ? (ROLA_W[praca.typ] ?? "warsztat") : "budowa";
      const nastepny = pozycjaNaTrasie(m, Math.min(1, postep + 0.02));
      const dx = nastepny.x - p.x;
      const idzie = stan.predkosc > 0 && (Math.abs(dx) > 1e-6 || Math.abs(nastepny.y - p.y) > 1e-6);
      const rysunek = `${czyKobieta(m) ? "k" : "m"}_${rola}_${idzie ? krok : 0}`;

      let ludek = this.ludki.get(m.id);
      if (!ludek) {
        ludek = { obraz: this.obraz(rysunek, x, y), rysunek };
        this.ludki.set(m.id, ludek);
      }
      if (ludek.rysunek !== rysunek) {
        this.podmien(ludek.obraz, rysunek);
        ludek.rysunek = rysunek;
      }
      ludek.obraz.setPosition(x, y).setDepth(y);
      // Idący w prawo ma być odwrócony — inaczej połowa osady maszeruje tyłem.
      if (idzie && Math.abs(dx) > 1e-6) ludek.obraz.setFlipX(dx > 0);
      const skala = (m.wiek < WIEK_DOROSLOSCI ? 0.72 : 0.95) / SKALA;
      ludek.obraz.setScale(skala);
    }

    for (const [id, ludek] of this.ludki) {
      if (zyje.has(id)) continue;
      ludek.obraz.destroy();
      this.ludki.delete(id);
    }
  }

  update(_czas: number, ms: number): void {
    const { mapa } = this.wejscie.stan();
    const t = this.time.now / 1000;
    this.teren.krok(ms);
    this.nastroj.krok(ms, this.cameras.main.worldView);
    this.przebieraj();
    this.przerysujLudzi();

    // Poza kadrem nic się nie rysuje, a w kadrze drzewa chwieją się na wietrze.
    const v = this.cameras.main.worldView;
    const wSzer = mapa.szerokosc + OBRZEZE * 2;
    for (let i = 0; i < this.kafelki.length; i++) {
      const k = this.kafelki[i];
      if (k.rzeczy.length === 0) continue;
      const x = ((i % wSzer) - OBRZEZE) * K;
      const y = (Math.floor(i / wSzer) - OBRZEZE) * K;
      const widac = x > v.x - 64 && x < v.right + 32 && y > v.y - 48 && y < v.bottom + 72;
      if (widac !== k.widac) {
        k.widac = widac;
        for (const r of k.rzeczy) r.obraz.setVisible(widac && (r.zimuje || this.pora !== "zima"));
      }
      if (!widac) continue;
      for (const r of k.rzeczy) {
        if (r.chwieje) r.obraz.rotation = Math.sin(t * 1.25 + x * 0.013 + y * 0.008) * 0.016;
      }
    }

    for (const [id, b] of this.bryly) {
      if (b.znak) b.znak.y += Math.sin(t * 3) * 0.05;
      if (!b.gotowy || !b.rysunek.startsWith("mlyn")) continue;
      const mlyn = this.wejscie.stan().budynki.find((x) => x.id === id);
      const stoi = !mlyn || mlyn.wstrzymany || mlyn.pracownicy.length === 0;
      b.dodatki[0].rotation += (ms / 1000) * (stoi ? 0.06 : 0.75);
    }
  }

  // -------------------------------------------------------------------------
  // Zaznaczanie i podgląd
  // -------------------------------------------------------------------------

  /** Rysuje drogę policzoną przez A*. null kasuje poprzednią. */
  pokazSciezke(kroki: Punkt[] | null, skad: Punkt | null): void {
    this.sciezka.clear();
    if (!kroki || !skad || kroki.length === 0) return;
    // Kropki, nie kreska: wygląda jak ślady na mapie, a nie jak kabel.
    const punkty = [skad, ...kroki];
    for (let i = 1; i < punkty.length; i++) {
      for (const t of [0.33, 0.66, 1]) {
        const x = (punkty[i - 1].x + (punkty[i].x - punkty[i - 1].x) * t + 0.5) * K;
        const y = (punkty[i - 1].y + (punkty[i].y - punkty[i - 1].y) * t + 0.5) * K;
        this.sciezka.fillStyle(0x3a2418, 0.45).fillEllipse(x, y + 1, 6.4, 4.6);
        this.sciezka.fillStyle(0xffe29a, 1).fillEllipse(x, y, 5, 3.6);
      }
    }
  }

  private ramka(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, barwa: number): void {
    g.fillStyle(barwa, 0.16).fillRoundedRect(x * K, y * K, w * K, h * K, 8);
    g.lineStyle(4, 0x2c1b12, 0.35).strokeRoundedRect(x * K, y * K + 1, w * K, h * K, 8);
    g.lineStyle(2, barwa, 1).strokeRoundedRect(x * K, y * K, w * K, h * K, 8);
  }

  podswietl(kafelek: Punkt | null, udane = true): void {
    this.zaznaczenie.clear();
    if (kafelek) this.ramka(this.zaznaczenie, kafelek.x, kafelek.y, 1, 1, udane ? BARWA_ZAZNACZENIA : BARWA_NIE_MOZNA);
  }

  /** Obrys budynku plus jego promień zbioru. Do zaznaczania i do podglądu budowy. */
  zaznaczBudynek(b: Budynek | null): void {
    this.zaznaczenie.clear();
    if (!b) return;
    const def = this.wejscie.dane.budynki[b.typ];
    this.rysujPromien(this.zaznaczenie, b, b.typ, BARWA_ZAZNACZENIA);
    this.ramka(this.zaznaczenie, b.x, b.y, def.szerokosc, def.wysokosc, BARWA_ZAZNACZENIA);
  }

  /**
   * Przewija kamerę na budynek. Panel „gdzie się korkuje" wypisuje winowajcę
   * ze współrzędnymi, a bez tego gracz musiałby szukać go wzrokiem po całej
   * planszy — zwykle gdzieś za lasem, poza kadrem.
   */
  pokazBudynek(b: Budynek): void {
    const def = this.wejscie.dane.budynki[b.typ];
    const cel = this.srodekWidoku((b.x + def.szerokosc / 2) * K, (b.y + def.wysokosc / 2) * K);
    this.cameras.main.pan(cel.x, cel.y, 450, "Sine.easeInOut");
  }

  /**
   * Podkład pod kursorem w trybie budowy: bryła budynku i — dla zbierających —
   * krąg, z którego będą brać. Bez tego kręgu gracz stawia leśniczówkę „gdzieś
   * przy lesie" i dopiero po tygodniu widzi, że nie sięga do drzew.
   */
  pokazPodklad(rog: Punkt | null, typ: TypBudynku | null, mozna: boolean, karczowanie = false): void {
    this.podklad.clear();
    this.duchBudynku.setVisible(false);
    if (!rog || !typ) return;

    const def = this.wejscie.dane.budynki[typ];
    const barwa = !mozna ? BARWA_NIE_MOZNA : karczowanie ? BARWA_KARCZOWANIE : BARWA_MOZNA;
    this.podklad.setDepth(NAD - 1);
    this.rysujPromien(this.podklad, rog, typ, barwa);
    this.podklad.fillStyle(barwa, 0.2).fillRoundedRect(rog.x * K, rog.y * K, def.szerokosc * K, def.wysokosc * K, 8);
    this.ramka(this.podklad, rog.x, rog.y, def.szerokosc, def.wysokosc, barwa);

    this.podmien(this.duchBudynku, kluczBudynku(typ, this.pora, 0));
    this.duchBudynku
      .setPosition(rog.x * K, rog.y * K)
      .setAlpha(0.82)
      .setTint(mozna ? 0xffffff : 0xff9a90)
      .setVisible(true);
  }

  private rysujPromien(g: Phaser.GameObjects.Graphics, rog: Punkt, typ: TypBudynku, barwa: number): void {
    const def = this.wejscie.dane.budynki[typ];
    if (def.promien <= 0) return;

    // Promień po ulepszeniach, nie z definicji — po „wozie i ścieżkach" krąg
    // ma urosnąć na oczach gracza, inaczej ulepszenie wygląda na nic.
    const promien = polePo(this.wejscie.dane, this.wejscie.stan().ulepszenia, typ, "promien") * K;
    const x = (rog.x + def.szerokosc / 2) * K;
    const y = (rog.y + def.wysokosc / 2) * K;
    g.fillStyle(barwa, 0.1).fillCircle(x, y, promien);
    g.lineStyle(4, 0x2c1b12, 0.25).strokeCircle(x, y, promien);
    g.lineStyle(1.8, barwa, 0.85).strokeCircle(x, y, promien);
  }

  /** Wóz osadników rusza z osady i znika za krawędzią mapy. */
  pokazWoz(droga: Punkt[]): void {
    if (droga.length < 2) return;
    const woz = this.obraz("woz", 0, 0);
    const jazda = { t: 0 };
    this.tweens.add({
      targets: jazda,
      t: droga.length - 1,
      duration: droga.length * 260,
      onUpdate: () => {
        const i = Math.min(droga.length - 2, Math.floor(jazda.t));
        const f = jazda.t - i;
        const x = (droga[i].x + (droga[i + 1].x - droga[i].x) * f + 0.5) * K;
        const y = (droga[i].y + (droga[i + 1].y - droga[i].y) * f + 0.8) * K;
        if (Math.abs(x - woz.x) > 0.01) woz.setFlipX(x < woz.x);
        woz.setPosition(x, y + Math.sin(jazda.t * 9) * 0.5).setDepth(y);
        woz.setAlpha(Math.min(1, (droga.length - 1 - jazda.t) / 2));
      },
      onComplete: () => woz.destroy(),
    });
  }

  /** Ognisko z wieńcami, dopóki trwa święto. */
  pokazSwieto(trwa: boolean): void {
    if (!trwa) {
      this.nastroj.zgasOgnisko();
      return;
    }
    const { mapa } = this.wejscie.stan();
    const s = mapa.start ?? { x: mapa.szerokosc / 2, y: mapa.wysokosc / 2 };
    const wolny = (x: number, y: number): boolean => {
      const k = x >= 0 && y >= 0 && x < mapa.szerokosc && y < mapa.wysokosc ? mapa.kafelki[indeks(mapa, x, y)] : null;
      return k !== null && k.zajetyPrzez === null && (k.teren === "laka" || k.teren === "ziemia");
    };
    // Dwa wolne kafelki obok siebie, jak najbliżej środka osady.
    for (let r = 0; r < 14; r++) {
      for (let y = s.y - r; y <= s.y + r; y++) {
        for (let x = s.x - r; x <= s.x + r; x++) {
          if (Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) !== r) continue;
          if (wolny(x, y) && wolny(x + 1, y)) return this.nastroj.zapalOgnisko((x + 1) * K, (y + 0.7) * K);
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // Kamera i klikanie
  // -------------------------------------------------------------------------

  /** Płótno ma tyle pikseli, ile fizyczny ekran, więc przybliżenie też je liczy. */
  private gestosc(): number {
    return 1 / this.scale.zoom;
  }

  /** Gdzie ustawić środek kamery, żeby punkt wypadł w środku niezasłoniętej mapy. */
  private srodekWidoku(x: number, y: number): Punkt {
    const z = this.wejscie.zaslona();
    const skala = this.gestosc() / this.cameras.main.zoom;
    return { x: x + ((z.prawo - z.lewo) / 2) * skala, y: y + ((z.dol - z.gora) / 2) * skala };
  }

  /** Mapa ma zawsze wypełniać ekran, inaczej widać, że świat się kończy. */
  private pilnujZblizenia(): void {
    const kamera = this.cameras.main;
    const { mapa } = this.wejscie.stan();
    const min = Math.max(
      kamera.width / ((mapa.szerokosc + OBRZEZE * 2) * K),
      kamera.height / ((mapa.wysokosc + OBRZEZE * 2) * K),
      0.7 * this.gestosc(),
    );
    kamera.setZoom(Phaser.Math.Clamp(kamera.zoom, min, ZBLIZENIE_MAKS * this.gestosc()));
  }

  /** Przybliża do wskazanego punktu ekranu, nie do środka: to, na co się patrzy, zostaje. */
  private przybliz(razy: number, x: number, y: number): void {
    const kamera = this.cameras.main;
    const przed = kamera.zoom;
    kamera.setZoom(przed * razy);
    this.pilnujZblizenia();
    const d = 1 / przed - 1 / kamera.zoom;
    kamera.scrollX += (x - kamera.width / 2) * d;
    kamera.scrollY += (y - kamera.height / 2) * d;
  }

  private ustawSterowanieKamera(): void {
    const kamera = this.cameras.main;
    this.input.addPointer(1); // drugi palec

    this.input.on("pointerdown", (wskaznik: Phaser.Input.Pointer) => {
      if (wskaznik.rightButtonDown()) {
        this.wejscie.naOdwolanie(this);
        return;
      }
      this.wcisnietyW = { x: wskaznik.x, y: wskaznik.y };
      this.przeciagano = false;
      this.rozstaw = 0;
    });

    this.input.on("pointermove", (wskaznik: Phaser.Input.Pointer) => {
      const { pointer1: a, pointer2: b } = this.input;
      if (a.isDown && b.isDown) {
        // Dwa palce: rozsuwanie przybliża, a mapa jedzie za środkiem między nimi.
        const teraz = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.rozstaw > 0) this.przybliz(teraz / this.rozstaw, (a.x + b.x) / 2, (a.y + b.y) / 2);
        this.rozstaw = teraz;
        this.przeciagano = true;
        return;
      }
      if (!wskaznik.isDown || !this.wcisnietyW) {
        const kafelek = this.kafelekPod(wskaznik);
        if (kafelek) this.wejscie.naRuchWskaznika(kafelek, this);
        return;
      }
      const odleglosc =
        Math.abs(wskaznik.x - this.wcisnietyW.x) + Math.abs(wskaznik.y - this.wcisnietyW.y);
      // Kilka pikseli luzu, żeby drgnięcie ręki nie zamieniało kliknięcia
      // w przeciąganie mapy. Palec drga bardziej niż myszka.
      if (odleglosc > (wskaznik.wasTouch ? 14 : 6) * this.gestosc()) this.przeciagano = true;
      if (!this.przeciagano) return;

      kamera.scrollX -= (wskaznik.x - wskaznik.prevPosition.x) / kamera.zoom;
      kamera.scrollY -= (wskaznik.y - wskaznik.prevPosition.y) / kamera.zoom;
    });

    this.input.on("pointerup", (wskaznik: Phaser.Input.Pointer) => {
      if (this.wcisnietyW && !this.przeciagano && !wskaznik.rightButtonReleased()) {
        const kafelek = this.kafelekPod(wskaznik);
        if (kafelek) this.wejscie.naKlikniecieKafelka(kafelek, this, wskaznik.wasTouch);
      }
      this.rozstaw = 0;
      this.wcisnietyW = null;
    });

    this.input.on(
      "wheel",
      (wskaznik: Phaser.Input.Pointer, _obiekty: unknown, _dx: number, dy: number) =>
        this.przybliz(Math.exp(-dy * 0.0013), wskaznik.x, wskaznik.y),
    );

    const klawisze = this.input.keyboard?.createCursorKeys();
    if (klawisze) {
      this.events.on("update", (_t: number, ms: number) => {
        const krok = (ms * 0.55 * this.gestosc()) / kamera.zoom;
        if (klawisze.left.isDown) kamera.scrollX -= krok;
        if (klawisze.right.isDown) kamera.scrollX += krok;
        if (klawisze.up.isDown) kamera.scrollY -= krok;
        if (klawisze.down.isDown) kamera.scrollY += krok;
      });
    }
  }

  private kafelekPod(wskaznik: Phaser.Input.Pointer): Punkt | null {
    const mapa = this.wejscie.stan().mapa;
    const swiat = this.cameras.main.getWorldPoint(wskaznik.x, wskaznik.y);
    const kafelek = { x: Math.floor(swiat.x / K), y: Math.floor(swiat.y / K) };
    if (kafelek.x < 0 || kafelek.y < 0 || kafelek.x >= mapa.szerokosc || kafelek.y >= mapa.wysokosc) {
      return null;
    }
    return kafelek;
  }
}
