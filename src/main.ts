/**
 * Ostoja — punkt wejścia warstwy przeglądarki.
 *
 * Skleja trzy rzeczy: symulację (src/sim), scenę Phasera (src/render) i
 * interfejs w DOM (src/ui). Phaser rysuje wyłącznie świat, cała reszta to
 * zwykły HTML nałożony na canvas (zasada 4).
 *
 * Tu też płynie czas: pętla dzienna woła tick() i dopiero po nim rusza ludźmi.
 * Chodzenie jest warstwą widoku, więc siedzi poza tickiem — inaczej narzędzie
 * balansujące, które mapy nie ma, musiałoby udawać, że ją ma.
 */

import Phaser from "phaser";

import type { Dane } from "./sim/budynki.ts";
import { kupUlepszenie } from "./sim/budynki.ts";
import type {
  Budynek,
  KonfiguracjaMapy,
  Punkt,
  StanGry,
  TypBudynku,
} from "./sim/typy.ts";
import type { Zdarzenia } from "./sim/tick.ts";
import { indeks } from "./sim/mapa.ts";
import { nowaGra } from "./sim/stan.ts";
import { tick } from "./sim/tick.ts";
import {
  anulujBudowe,
  drzewaPod,
  mozliwaBudowa,
  rozbierz,
  rozpocznijBudowe,
} from "./sim/budowa.ts";
import { policzBilans } from "./sim/bilans.ts";
import { ruszLudzi } from "./sim/ludzie.ts";
import { swiatMapy } from "./sim/swiat.ts";
import { zrobZapasy } from "./sim/osada.ts";
import {
  borTeraz,
  czyKoniecSprintu,
  drzewNaMapie,
  drzewNaStarcie,
  zdobyteZakonczenia,
} from "./sim/zakonczenia.ts";
import { NAZWY_STOPNI } from "./sim/stopnie.ts";
import { znajdzSciezke } from "./sim/szukanie.ts";
import { utworzLos } from "./sim/los.ts";
import { ScenaGry } from "./render/scenaGry.ts";
import { rysujPasek } from "./ui/pasek.ts";
import { utworzMenuBudowy } from "./ui/menuBudowy.ts";
import { utworzPanel } from "./ui/panel.ts";
import { utworzKorki } from "./ui/korki.ts";
import { utworzKodeks } from "./ui/kodeks.ts";
import { utworzSamouczek } from "./ui/samouczek.ts";
import { utworzEkranKonca } from "./ui/koniec.ts";
import { opisWyprawy, utworzMenuWypraw } from "./ui/wyprawy.ts";
import { utworzMenuUlepszen } from "./ui/ulepszenia.ts";
import { utworzMenuSwiat } from "./ui/swieta.ts";
import { utworzMenuWozu } from "./ui/woz.ts";
import { utworzUklad } from "./ui/uklad.ts";
import { ikona } from "./ui/ikony.ts";
import { podmien } from "./ui/podmien.ts";
import { utworzDzwieki } from "./dzwieki.ts";
import { stanSwieta, trwajaceSwieto, urzadzSwieto } from "./sim/swieta.ts";
import { wyprawWoz } from "./sim/woz.ts";
import "./styl.css";
import type { KrokSamouczka } from "./ui/samouczek.ts";
import type { WpisKodeksu } from "./ui/kodeks.ts";
import type { DefinicjaZakonczenia } from "./sim/zakonczenia.ts";
import type { DefinicjaWyprawy } from "./sim/typy.ts";
import { bezczynneRece, mozliwaWyprawa, wyslijWyprawe } from "./sim/wyprawy.ts";
import {
  krokSamouczka,
  skasujZapis,
  skasujZapisReczny,
  wczytajGre,
  wczytajKraine,
  zapamietajKrokSamouczka,
  zapiszGre,
  zapiszKraine,
} from "./zapis.ts";
import type { Kraina, StanKrainy } from "./sim/kraina.ts";
import {
  mapaMiejsca,
  miejsceO,
  nastepneMiejsce,
  nowaKraina,
  poryRokuMiejsca,
  pozegnanie,
  umiejetnosciNa,
  wiedzaDoOsady,
  zakonczeniaMiejsca,
  zamknijMiejsce,
} from "./sim/kraina.ts";
import { utworzEkranKrainy } from "./ui/kraina.ts";

import budynki from "../dane/budynki.json";
import ulepszenia from "../dane/ulepszenia.json";
import stale from "../dane/stale.json";
import konfiguracjaMapy from "../dane/mapa.json";
import wpisyKodeksu from "../dane/kodeks.json";
import wpisyZakonczen from "../dane/zakonczenia.json";
import rodzajeWypraw from "../dane/wyprawy.json";
import krokiSamouczka from "../dane/samouczek.json";
import swieta from "../dane/swieta.json";
import opisKrainy from "../dane/kraina.json";

const dane = {
  budynki,
  ulepszenia,
  stale,
  swieta,
  wyprawy: rodzajeWypraw as DefinicjaWyprawy[],
} as unknown as Dane & { wyprawy: DefinicjaWyprawy[] };
const konfigMapyBazowa = konfiguracjaMapy as KonfiguracjaMapy;
const kraina = opisKrainy as unknown as Kraina;
/** Profil sezonowy z pliku, zanim miejsce go nadpisze. Kamieniec ma krótkie lato. */
const poryBazowe = dane.stale.moznikiPorRoku;
/** Progi zakończeń z pliku, zanim miejsce je nadpisze. */
const zakonczeniaBazowe = dane.stale.zakonczenia;

let stanKrainy: StanKrainy = wczytajKraine() ?? nowaKraina(kraina);

/**
 * Ustawia grę na miejsce krainy: mapa dostaje jego teren, a stałe jego profil
 * sezonowy. Poza tymi dwiema rzeczami miejsca różnią się wyłącznie opowieścią —
 * bo teren wystarczy, żeby o osadzie decydował inny duch.
 */
let konfigMapy: KonfiguracjaMapy = konfigMapyBazowa;
function ustawMiejsce(id: string): void {
  const m = miejsceO(kraina, id);
  konfigMapy = mapaMiejsca(konfigMapyBazowa, m);
  dane.stale.moznikiPorRoku = poryRokuMiejsca(poryBazowe, m);
  dane.stale.zakonczenia = zakonczeniaMiejsca(zakonczeniaBazowe, m);
}
ustawMiejsce(stanKrainy.biezace);

/** Nowa osada na bieżącym miejscu krainy, z tym, co przynieśli ludzie. */
function osadaNaMiejscu(ziarno: number): StanGry {
  ustawMiejsce(stanKrainy.biezace);
  return nowaGra(dane, konfigMapy, ziarno, {
    miejsce: stanKrainy.biezace,
    umiejetnosci: umiejetnosciNa(kraina, stanKrainy.biezace),
    kodeks: wiedzaDoOsady(stanKrainy),
    wyprawieni: stanKrainy.wyprawieni,
  });
}

// ---------------------------------------------------------------------------
// Stan
// ---------------------------------------------------------------------------

const podpowiedz = document.querySelector<HTMLDivElement>("#podpowiedz")!;
let schowanie = 0;
/** Wiadomość nad mapą. Znika sama, a długa stoi dłużej, bo dziecko czyta powoli. */
function powiedz(tekst: string): void {
  podpowiedz.textContent = tekst;
  podpowiedz.classList.add("widoczna");
  clearTimeout(schowanie);
  schowanie = window.setTimeout(() => podpowiedz.classList.remove("widoczna"), 5000 + tekst.length * 70);
}

/**
 * Ziarno w adresie otwiera osadę próbną: zawsze tę samą mapę od pierwszego dnia.
 * Nie czyta zapisu i go nie rusza, więc sprawdzanie mapy nie kasuje niczyjej gry.
 */
const ziarnoZAdresu = new URLSearchParams(location.search).get("ziarno");
const probna = ziarnoZAdresu !== null;
const noweZiarno = (): number => (ziarnoZAdresu === null ? Date.now() % 100000 : Number(ziarnoZAdresu));

/** Czy pokazać wprowadzenie po starcie. Wczytana osada go nie dostaje —
 *  gracz wraca do gry w toku, a nie zaczyna nowe miejsce. */
let wprowadzicWMiejsce = false;

function zacznij(): StanGry {
  const zapisany = probna ? null : wczytajGre();
  if (zapisany === null) {
    wprowadzicWMiejsce = true;
    return osadaNaMiejscu(noweZiarno());
  }
  if (zapisany.ok) {
    // Zapis wie, na którym miejscu stoi jego osada — bez tego wczytana gra
    // dostałaby teren i pory roku bieżącego miejsca krainy, a nie swojego.
    if (zapisany.stan.miejsce) ustawMiejsce(zapisany.stan.miejsce);
    // Autozapis pamięta tempo z chwili zamknięcia karty, a gra ma czekać na gracza.
    zapisany.stan.predkosc = 0;
    return zapisany.stan;
  }

  // Zapis jest, ale nie da się go odczytać. Gra ma ruszyć mimo to — z nową
  // osadą i wyjaśnieniem, a nie z białym ekranem.
  powiedz(`Nie udało się wczytać zapisu: ${zapisany.powod}. Zaczynam od nowa.`);
  wprowadzicWMiejsce = true;
  return osadaNaMiejscu(noweZiarno());
}

let stan: StanGry = zacznij();
let los = utworzLos(stan.ziarno);
const swiat = swiatMapy(() => stan, dane);

/** Typ budynku trzymany „w ręce". null = zwykłe oglądanie osady. */
let trybBudowy: TypBudynku | null = null;
/** Rodzaj wyprawy czekający na wskazanie celu. Wyklucza się z trybem budowy. */
let trybWyprawy: string | null = null;
let nrWyprawy = 0;
/** Identyfikator, nie obiekt — po wczytaniu zapisu budynki są nowymi obiektami. */
let zaznaczony: string | null = null;
let zaznaczonyKafelek: Punkt | null = null;
/** Miejsce pokazane palcem. Drugie dotknięcie w to samo miejsce stawia. */
let pokazane = "";
/** Ile wpisów Kodeksu było ostatnio — żeby zauważyć nowy i o nim powiedzieć. */
let ostatnioWKodeksie = 0;
/** Czy ekran końcowy już się pokazał. Ma się pokazać raz, nie co dzień. */
let juzPodsumowane = false;

function budynekPo(id: string | null): Budynek | null {
  return stan.budynki.find((b) => b.id === id) ?? null;
}

/** Lewy górny róg tak, żeby bryła siedziała pod kursorem, a nie obok niego. */
function rogPodKursorem(kafelek: Punkt, typ: TypBudynku): Punkt {
  const def = dane.budynki[typ];
  return {
    x: kafelek.x - Math.floor((def.szerokosc - 1) / 2),
    y: kafelek.y - Math.floor((def.wysokosc - 1) / 2),
  };
}

// ---------------------------------------------------------------------------
// Scena
// ---------------------------------------------------------------------------

const scena = new ScenaGry({
  dane,
  konfigMapy: () => konfigMapy,
  stan: () => stan,
  gotowe: (scena) => {
    scena.pokazLeszego(stan.duchy.leszyBlokuje);
    scena.pokazSwieto(trwajaceSwieto(stan, dane) !== null);
    odswiezInterfejs();
  },
  postepDnia: () => postepDnia(),
  zaslona: () => uklad.zaslona(),

  naRuchWskaznika(kafelek, scena) {
    if (trybBudowy) podgladBudowy(kafelek, scena);
  },

  naOdwolanie: () => odloz(),

  naKlikniecieKafelka(kafelek, scena, dotyk) {
    if (trybWyprawy) {
      wyslij(kafelek);
      return;
    }
    if (trybBudowy) {
      // Palec zasłania to, co wskazuje, i nie ma czym najechać na mapę. Pierwsze
      // dotknięcie pokazuje więc podgląd z kręgiem, a drugie stawia.
      const tu = `${kafelek.x},${kafelek.y}`;
      if (dotyk && pokazane !== tu) {
        pokazane = tu;
        const mozna = podgladBudowy(kafelek, scena);
        powiedz(mozna.ok ? "Dotknij jeszcze raz, a budowa ruszy właśnie tutaj." : `Tu nie postawisz: ${mozna.powod}.`);
        return;
      }
      postaw(kafelek, scena);
      return;
    }
    zaznacz(kafelek, scena);
  },
});

function podgladBudowy(kafelek: Punkt, scena: ScenaGry): ReturnType<typeof mozliwaBudowa> {
  const typ = trybBudowy!;
  const rog = rogPodKursorem(kafelek, typ);
  const wynik = mozliwaBudowa(stan, dane, typ, rog);
  // Żółty podkład zamiast zielonego mówi „postawisz, ale wytniesz las" —
  // zanim gracz kliknie, a nie po fakcie.
  scena.pokazPodklad(rog, typ, wynik.ok, wynik.ok && drzewaPod(stan, dane, typ, rog) > 0);
  return wynik;
}

/** Puszcza to, co gracz trzyma w ręce: budynek albo wyprawę. */
function odloz(): void {
  if (!trybBudowy && !trybWyprawy) return;
  powiedz(trybWyprawy ? "Wyprawa odwołana." : "Odłożone.");
  trybBudowy = null;
  trybWyprawy = null;
  scena.pokazPodklad(null, null, false);
  odswiezInterfejs();
}

/** Numer zaczyna się od zera po każdym odświeżeniu strony, a zapis pamięta stare budynki. */
function noweIdBudynku(): string {
  for (let nr = 0; ; nr++) {
    const id = `b_${stan.czas.rok}_${stan.czas.dzien}_${nr}`;
    if (!budynekPo(id)) return id;
  }
}

function postaw(kafelek: Punkt, scena: ScenaGry): void {
  const typ = trybBudowy!;
  const rog = rogPodKursorem(kafelek, typ);
  const wynik = mozliwaBudowa(stan, dane, typ, rog);
  if (!wynik.ok) {
    powiedz(`Tu nie postawisz: ${wynik.powod}.`);
    return;
  }

  const { budynek, wykarczowane } = rozpocznijBudowe(stan, dane, typ, rog, noweIdBudynku());
  // Jeden budynek na kliknięcie. Trzymanie typu w ręce po postawieniu kusi do
  // zastawienia całej polany naraz, a wtedy kolejka budowy stoi przez pół roku.
  trybBudowy = null;
  zaznaczony = budynek.id;
  zaznaczonyKafelek = null;

  scena.pokazPodklad(null, null, false);
  scena.przerysujTeren();
  scena.przerysujBudynki();
  scena.zaznaczBudynek(budynek);
  dzwieki.postawiono();
  odswiezInterfejs();
  powiedz(
    `${dane.budynki[typ].nazwa}: plac budowy stanął. ` +
      (wykarczowane > 0
        ? `Wyciętych drzew: ${Math.round(wykarczowane)}, a drewno z nich poszło do magazynu. `
        : "") +
      `Budowniczowie przyjdą, gdy skończą wcześniejsze place.`,
  );
}

/**
 * Wysłanie wyprawy. Cel wskazuje się kliknięciem w mapę — dlatego zła okolica
 * musi dać zrozumiałą odpowiedź, a nie ciche nic: dziecko klika w las, żeby
 * łowić ryby, i ma się dowiedzieć dlaczego to nie zadziałało.
 */
function wyslij(kafelek: Punkt): void {
  const rodzaj = trybWyprawy!;
  const def = dane.wyprawy.find((w) => w.id === rodzaj)!;
  const mozna = mozliwaWyprawa(stan, dane, rodzaj, kafelek);

  if (!mozna.ok) {
    const gdzie = Array.isArray(def.teren) ? def.teren.join(" albo ") : def.teren;
    powiedz(
      mozna.powod === "zly-teren"
        ? `${def.nazwa}: trzeba kliknąć tam, gdzie jest ${gdzie}.`
        : mozna.powod === "nie-dojda"
          ? "Tam nie ma jak dojść, bo droga jest odcięta."
          : mozna.powod === "brak-rak"
            ? "Nikt nie stoi bez roboty. Wstrzymaj jakiś budynek, żeby zwolnić ręce."
            : "Nie da się teraz wysłać wyprawy.",
    );
    return;
  }

  const wyprawa = wyslijWyprawe(stan, dane, rodzaj, kafelek, `w_${nrWyprawy++}`);
  trybWyprawy = null;
  odswiezInterfejs();
  if (wyprawa) powiedz(opisWyprawy(def, wyprawa.ludzie.length, wyprawa.dniRazem, wyprawa.ladunek));
}

function zaznacz(kafelek: Punkt, scena: ScenaGry): void {
  const mapa = stan.mapa;
  const pole = mapa.kafelki[indeks(mapa, kafelek.x, kafelek.y)];
  const budynek = budynekPo(pole.zajetyPrzez);

  if (budynek) {
    zaznaczony = budynek.id;
    zaznaczonyKafelek = null;
    scena.zaznaczBudynek(budynek);
    scena.pokazSciezke(null, null);
    odswiezInterfejs();
    return;
  }

  zaznaczony = null;
  zaznaczonyKafelek = kafelek;

  // Droga z osady zostaje z kroku 3: to najprostszy sposób, żeby zobaczyć,
  // że A* na prawdziwej mapie naprawdę dochodzi tam, gdzie ma dojść.
  const osada = mapa.start;
  const kroki = osada
    ? znajdzSciezke(mapa, osada, kafelek, { obokCelu: !pole.przechodni })
    : null;
  scena.podswietl(kafelek, kroki !== null);
  scena.pokazSciezke(kroki, osada ?? null);
  odswiezInterfejs();
}

/** Pikseli ekranu na piksel strony. Powyżej półtora oko nie widzi różnicy, a tablet tak. */
const gestosc = (): number => Math.min(1.5, window.devicePixelRatio || 1);

const gra = new Phaser.Game({
  // Grunt maluje shader, więc zwykłe płótno 2D nie wystarczy.
  type: Phaser.WEBGL,
  parent: "gra",
  backgroundColor: "#14201f",
  scale: {
    mode: Phaser.Scale.NONE,
    width: Math.round(window.innerWidth * gestosc()),
    height: Math.round(window.innerHeight * gestosc()),
    zoom: 1 / gestosc(),
  },
  // Rysunki powstają trzy razy większe, niż stoją na mapie. Bez mipmap po
  // oddaleniu kamery migotałyby krawędzie gontów i gałęzi.
  render: { antialias: true, roundPixels: false, mipmapFilter: "LINEAR_MIPMAP_LINEAR" },
  scene: scena,
});

window.addEventListener("resize", () => {
  gra.scale.setZoom(1 / gestosc());
  gra.scale.resize(Math.round(window.innerWidth * gestosc()), Math.round(window.innerHeight * gestosc()));
});

// Prawy przycisk odwołuje budowę, więc menu przeglądarki musi zniknąć.
document
  .querySelector("#gra")!
  .addEventListener("contextmenu", (zdarzenie) => zdarzenie.preventDefault());

// ---------------------------------------------------------------------------
// Pętla dzienna
// ---------------------------------------------------------------------------

const MS_NA_DZIEN = dane.stale.sekundNaDzien * 1000;
/** Ile dni wolno nadgonić w jednej klatce, gdy karta była w tle. */
const MAKS_DNI_NARAZ = 4;
const DNI_MIEDZY_ZAPISAMI = 3;

let nazbierane = 0;
let ostatniCzas = performance.now();

/**
 * Ułamek dnia, który już minął. Scena prowadzi po nim ludzi, więc musi rosnąć
 * płynnie — pętla dzienna tyka co 50 ms, a klatek jest trzy razy więcej, stąd
 * doliczenie czasu, który upłynął od ostatniego jej przebiegu.
 */
function postepDnia(): number {
  const doliczone =
    stan.predkosc === 0
      ? nazbierane
      : nazbierane + (performance.now() - ostatniCzas) * stan.predkosc;
  return Math.max(0, Math.min(1, doliczone / MS_NA_DZIEN));
}

function dzien(): void {
  const z = tick(stan, dane, swiat, los);
  ruszLudzi(stan, dane);

  if (swiat.odbierzZmianeTerenu()) scena.przerysujTeren();
  scena.pokazPore(stan.czas.pora);
  scena.przerysujBudynki();
  // Duchów nie rysujemy — rysujemy ich skutki (sekcja 9 dokumentu).
  scena.pokazLeszego(stan.duchy.leszyBlokuje);
  if (z.ukradzione > 0.5) scena.mrugnijMagazynem();
  const wybrany = budynekPo(zaznaczony);
  if (zaznaczony && !wybrany) zaznaczony = null; // zwinięty plac budowy
  scena.zaznaczBudynek(wybrany);

  scena.pokazSwieto(trwajaceSwieto(stan, dane) !== null);

  odswiezInterfejs();
  opowiedz(z);
  sprawdzKoniec();
  if (stan.czas.dzien % DNI_MIEDZY_ZAPISAMI === 0) autozapis();
}

/**
 * Pięć lat i koniec — zegar całej gry (etap 3 z PLAN.md). Bez niego usunięcie
 * zużycia zamienia Ostoję w piaskownicę, w której czekanie jest darmowe.
 * Czas staje sam: ekran podsumowania nad płynącą grą byłby nie do przeczytania.
 */
function sprawdzKoniec(): void {
  if (!czyKoniecSprintu(stan, dane) || ekranKonca.czyWidoczny() || juzPodsumowane) {
    return;
  }
  juzPodsumowane = true;
  ustawPredkosc(0);
  const tuStoimy = miejsceO(kraina, stan.miejsce ?? stanKrainy.biezace);
  const dalej = nastepneMiejsce(kraina, tuStoimy.id);
  ekranKonca.pokaz({
    lat: dane.stale.sprint.lat,
    miejsce: tuStoimy.nazwa,
    pozegnanie: pozegnanie(tuStoimy, zdobyteZakonczenia(stan, dane)),
    nastepne: dalej ? tuStoimy.woz!.cel : null,
    ludnosc: stan.mieszkancy.length,
    zdobyte: zdobyteZakonczenia(stan, dane),
    borPrzed: stan.borNaStarcie ?? borTeraz(stan),
    borPo: borTeraz(stan),
    szerokoscMapy: stan.mapa.szerokosc,
    drzewPrzed: drzewNaStarcie(stan),
    drzewPo: drzewNaMapie(stan),
  });
}

/**
 * Zapis bez pytania. Wprowadzenie do nowego miejsca jeszcze się nie liczy: kto
 * zamknie kartę przed „Zaczynamy”, ma je następnym razem zobaczyć od początku.
 */
function autozapis(): void {
  const przedStartem = stan.czas.rok === 0 && stan.czas.dzien === 0 && ekranKrainy.czyWidoczny();
  if (probna || przedStartem) return;
  const wynik = zapiszGre(stan);
  if (!wynik.ok) powiedz(`Osada się nie zapisuje: ${wynik.powod}.`);
}
// Telefon potrafi zabić kartę w tle bez ostrzeżenia, więc zapisujemy przy każdym
// zejściu z ekranu, a nie dopiero przy zamknięciu.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) autozapis();
});
window.addEventListener("pagehide", autozapis);

/** Krótka wiadomość o tym, co się dziś wydarzyło. Cisza, gdy nic. */
function opowiedz(z: Zdarzenia): void {
  const slowa: string[] = [];
  for (const id of z.wybudowane) {
    const b = budynekPo(id);
    if (b) slowa.push(`${dane.budynki[b.typ].nazwa} gotowa.`);
  }
  if (z.przybysze.length > 0) {
    slowa.push(
      z.przybysze.length === 1
        ? "Przyszedł nowy osadnik."
        : `Przyszło ${z.przybysze.length} nowych osadników.`,
    );
  }
  if (z.zmarli.length > 0) slowa.push(`Pożegnaliśmy ${z.zmarli.length} osób.`);
  if (z.przezimowano) slowa.push("Zima minęła spokojnie, bo zapasy się przydały.");
  if (z.awans) dzwieki.awans();
  else if (z.wybudowane.length > 0) dzwieki.gotowe();
  if (z.awans) {
    slowa.push(
      `Osada awansowała: ${NAZWY_STOPNI[z.awans]}! Na liście budowy przybyło nowych rzeczy.`,
    );
  }
  for (const w of z.wyprawyWrocily) {
    const def = dane.wyprawy.find((d) => d.id === w.rodzaj);
    slowa.push(`Wróciła wyprawa: ${def?.nazwa ?? w.rodzaj}.`);
  }
  if (z.leszySieOdezwal) slowa.push("Leszy wstrzymał wyrąb. Sadź drzewa.");
  // Domowik jest niewidzialny, więc jedyne, co po nim zostaje, to znikające
  // liczby. Bez tej wiadomości magazyn chudnie bez wyjaśnienia.
  if (z.ukradzione > 0.5) {
    // Rada musi mówić o czymś, co gracz może zrobić (zasada 10 z PLAN.md).
    // Miski się nie stawia — miska jest wtedy, gdy stoi kapliczka i w spiżarni
    // jest jedzenie. „Postaw miskę" kazało szukać guzika, którego nie ma.
    const maKapliczke = stan.budynki.some((b) => b.typ === "kapliczka" && b.wybudowany);
    slowa.push(
      `Domowik podebrał ${Math.round(z.ukradzione)} z magazynu: ` +
        (maKapliczke
          ? "w spiżarni pusto, a on je z tego, co w niej jest."
          : "postaw kapliczkę, to przestanie."),
    );
  }
  // Południca zabiera na koniec żniw i to musi wybrzmieć imieniem, nie liczbą.
  for (const imie of z.poludnicaZabrala) {
    slowa.push(`Południca zabrała ${imie} z pola. Żniwa bez jednego dnia przerwy.`);
  }
  if (z.wodnikSieOdezwal) slowa.push("Wodnik zauważył młyn nad wodą.");
  const NAZWY_DUCHOW: Record<string, string> = {
    leszy: "leszym",
    domowik: "domowikiem",
    poludnica: "południcą",
    wodnik: "wodnikiem",
  };
  for (const p of z.przymierza) {
    slowa.push(`Przymierze z ${NAZWY_DUCHOW[p] ?? p}!`);
  }
  // Nowy wpis w Kodeksie to nagroda za przeżycie czegoś, nie za odpowiedź.
  if (stan.kodeks.length > ostatnioWKodeksie) {
    ostatnioWKodeksie = stan.kodeks.length;
    slowa.push("Nowy wpis w Kodeksie.");
  }
  const swieto = stanSwieta(stan, dane);
  if (swieto.otwarte && !swieto.obchodzone && swieto.dniDoKonca === swieto.def.doDnia - swieto.def.odDnia + 1) {
    slowa.push(`${swieto.def.nazwa} można obchodzić od dziś. Zajrzyj do zakładki „Święta”.`);
  }
  if (slowa.length > 0) powiedz(slowa.join(" "));
}

setInterval(() => {
  const teraz = performance.now();
  const minelo = teraz - ostatniCzas;
  ostatniCzas = teraz;
  if (stan.predkosc === 0) return;
  if (czyKoniecSprintu(stan, dane)) return;

  nazbierane += minelo * stan.predkosc;
  let dni = 0;
  while (nazbierane >= MS_NA_DZIEN && dni < MAKS_DNI_NARAZ) {
    nazbierane -= MS_NA_DZIEN;
    dzien();
    dni++;
  }
  if (dni === MAKS_DNI_NARAZ) nazbierane = 0;
}, 50);

// ---------------------------------------------------------------------------
// Interfejs w DOM (zasada 4)
// ---------------------------------------------------------------------------

const uklad = utworzUklad(() => odloz());
const dzwieki = utworzDzwieki(() => ({
  pora: stan.czas.pora,
  czasPlynie: stan.predkosc > 0,
  rabia: stan.budynki.some((b) => b.typ === "lesniczowka" && b.pracownicy.length > 0 && !b.zablokowanyPrzez),
  buduja: stan.budynki.some((b) => !b.wybudowany && b.pracownicy.length > 0),
}));
document.addEventListener("click", (zdarzenie) => {
  if ((zdarzenie.target as Element).closest("button, summary")) dzwieki.klik();
});

const elPasek = document.querySelector<HTMLElement>("#pasek")!;
const elMenu = document.querySelector<HTMLElement>("#budowa")!;
const elZakladkaWypraw = document.querySelector<HTMLElement>("#rodzaje-wypraw")!;
const elPanel = document.querySelector<HTMLElement>("#panel")!;
const elSterowanie = document.querySelector<HTMLElement>("#sterowanie")!;
const elKorki = document.querySelector<HTMLElement>("#korki")!;
const elKodeks = document.querySelector<HTMLElement>("#kodeks")!;
const elSamouczek = document.querySelector<HTMLElement>("#samouczek")!;
const elKoniec = document.querySelector<HTMLElement>("#koniec")!;
const elUlepszenia = document.querySelector<HTMLElement>("#ulepszenia")!;

const menu = utworzMenuBudowy(elMenu, dane, (typ) => {
  trybBudowy = typ;
  pokazane = "";
  if (typ) uklad.odslonMape();
  if (typ) trybWyprawy = null;
  scena.pokazPodklad(null, null, false);
  odswiezInterfejs();
  powiedz(
    typ
      ? `${dane.budynki[typ].nazwa}: wskaż na mapie, gdzie ma stanąć.`
      : "Odłożone.",
  );
});

const menuWypraw = utworzMenuWypraw(
  elZakladkaWypraw,
  dane.wyprawy,
  (rodzaj) => {
    trybWyprawy = rodzaj;
    if (rodzaj) uklad.odslonMape();
    // Wyprawa i budowa wykluczają się — obie chcą następnego kliknięcia w mapę.
    if (rodzaj) trybBudowy = null;
    scena.pokazPodklad(null, null, false);
    odswiezInterfejs();
    const def = dane.wyprawy.find((w) => w.id === rodzaj);
    powiedz(
      def
        ? `${def.nazwa}: wskaż na mapie, dokąd mają iść.`
        : "Wyprawa odwołana.",
    );
  },
);

const menuUlepszen = utworzMenuUlepszen(elUlepszenia, dane, (id) => {
  const def = dane.ulepszenia.find((u) => u.id === id);
  if (!kupUlepszenie(stan, dane, id)) return;
  odswiezInterfejs();
  // Krąg leśniczówki rośnie na oczach gracza, więc scena musi się dowiedzieć.
  scena.zaznaczBudynek(budynekPo(zaznaczony));
  dzwieki.awans();
  powiedz(`${def?.nazwa ?? id}: od dziś osada to umie.`);
});

const menuSwiat = utworzMenuSwiat(document.querySelector<HTMLElement>("#swieta")!, dane, () => {
  const swieto = urzadzSwieto(stan, dane);
  if (!swieto) return;
  scena.pokazSwieto(true);
  dzwieki.swieto();
  odswiezInterfejs();
  powiedz(swieto.poSwiecie);
});

const menuWozu = utworzMenuWozu(document.querySelector<HTMLElement>("#woz")!, dane, () => {
  const imiona = wyprawWoz(stan, dane);
  if (!imiona) return;
  const droga = drogaZaMape();
  if (droga) scena.pokazWoz(droga);
  odswiezInterfejs();
  powiedz(`${miejsceO(kraina, stan.miejsce ?? stanKrainy.biezace).woz!.ruszyl} Pojechali: ${imiona.join(", ")}.`);
});

/** Droga z osady do najbliższego kafelka na krawędzi, do którego da się dojść. */
function drogaZaMape(): Punkt[] | null {
  const { mapa } = stan;
  const start = mapa.start;
  if (!start) return null;
  const brzeg = mapa.kafelki
    .map((k, i) => ({ k, x: i % mapa.szerokosc, y: Math.floor(i / mapa.szerokosc) }))
    .filter(({ k, x, y }) => k.przechodni && (x === 0 || y === 0 || x === mapa.szerokosc - 1 || y === mapa.wysokosc - 1))
    .sort((a, b) => Math.hypot(a.x - start.x, a.y - start.y) - Math.hypot(b.x - start.x, b.y - start.y));
  for (const { x, y } of brzeg) {
    const kroki = znajdzSciezke(mapa, start, { x, y });
    if (kroki) return [start, ...kroki];
  }
  return null;
}

const kodeks = utworzKodeks(elKodeks, wpisyKodeksu as WpisKodeksu[], () => {
  kodeks.zamknij();
});

const elKraina = document.querySelector<HTMLElement>("#kraina")!;

const ekranKrainy = utworzEkranKrainy(elKraina, kraina, () => {
  ekranKrainy.ukryj();
  powiedz(
    `${miejsceO(kraina, stanKrainy.biezace).nazwa}. Osada stoi na pauzie, więc rozejrzyj się spokojnie ` +
      `i puść czas, kiedy zechcesz.`,
  );
});

/** Nowa osada na tym samym miejscu krainy, z wprowadzeniem od nowa. */
function zacznijMiejsceOdNowa(): void {
  // Bez tego zamknięcie karty na wprowadzeniu przywraca osadę z poprzedniego
  // miejsca, a jej ekran końca drugi raz przesuwa kampanię.
  if (!probna) skasujZapis();
  wczytajStan(osadaNaMiejscu(Date.now() % 100000));
  ekranKrainy.pokaz(miejsceO(kraina, stanKrainy.biezace), stanKrainy);
}

const ekranKonca = utworzEkranKonca(
  elKoniec,
  wpisyZakonczen as DefinicjaZakonczenia[],
  () => {
    ekranKonca.ukryj();
    zacznijMiejsceOdNowa();
  },
  () => {
    // Ruszamy dalej: miejsce się zamyka, Kodeks i umiejętności idą z ludźmi,
    // surowce zostają na miejscu (zasada 9 z PLAN.md).
    ekranKonca.ukryj();
    stanKrainy = zamknijMiejsce(
      kraina,
      stanKrainy,
      zdobyteZakonczenia(stan, dane),
      stan.kodeks,
      stan.wyprawieni,
    );
    if (!probna) {
      zapiszKraine(stanKrainy);
      skasujZapisReczny();
    }
    zacznijMiejsceOdNowa();
  },
);

const samouczek = utworzSamouczek(
  elSamouczek,
  krokiSamouczka as KrokSamouczka[],
  zapamietajKrokSamouczka,
  krokSamouczka(),
);

// Escape zamyka Kodeks. Prawy przycisk zostaje odwoływaniem budowy.
document.addEventListener("keydown", (zdarzenie) => {
  if (zdarzenie.key === "Escape" && kodeks.czyOtwarty()) kodeks.zamknij();
});

const panel = utworzPanel(elPanel, dane, {
  zamknij() {
    zaznaczony = null;
    zaznaczonyKafelek = null;
    scena.zaznaczBudynek(null);
    scena.pokazSciezke(null, null);
    odswiezInterfejs();
  },
  wstrzymaj(b) {
    b.wstrzymany = !b.wstrzymany;
    scena.przerysujBudynki();
    odswiezInterfejs();
    powiedz(b.wstrzymany ? "Wstrzymane, ludzie idą gdzie indziej." : "Znowu pracuje.");
  },
  rozbierz(b) {
    const nazwa = dane.budynki[b.typ].nazwa;
    if (!rozbierz(stan, dane, b)) return;
    zaznaczony = null;
    scena.przerysujTeren();
    scena.przerysujBudynki();
    scena.zaznaczBudynek(null);
    odswiezInterfejs();
    powiedz(`${nazwa}: rozebrane, a połowa budulca wróciła do magazynu.`);
  },
  anuluj(b) {
    if (!anulujBudowe(stan, dane, b)) return;
    zaznaczony = null;
    scena.przerysujTeren();
    scena.przerysujBudynki();
    scena.zaznaczBudynek(null);
    odswiezInterfejs();
    powiedz("Budowa zwinięta, surowce wróciły do magazynu.");
  },
});

const korki = utworzKorki(
  elKorki,
  (id) => {
    const b = budynekPo(id);
    if (!b) return;
    zaznaczony = id;
    zaznaczonyKafelek = null;
    scena.zaznaczBudynek(b);
    scena.pokazSciezke(null, null);
    scena.pokazBudynek(b);
    odswiezInterfejs();
  },
  () => {
    if (!zrobZapasy(stan, dane)) return;
    odswiezInterfejs();
    powiedz(
      "Zapasy odłożone. Zima minie normalnie: las i pole dadzą tyle co zwykle, " +
        "a osadnicy będą przychodzić dalej.",
    );
  },
);

function odswiezInterfejs(): void {
  rysujPasek(elPasek, stan, dane);
  menu.odswiez(stan, trybBudowy);

  const budynek = budynekPo(zaznaczony);
  const kafelek =
    !budynek && zaznaczonyKafelek
      ? {
          punkt: zaznaczonyKafelek,
          ...stan.mapa.kafelki[indeks(stan.mapa, zaznaczonyKafelek.x, zaznaczonyKafelek.y)],
        }
      : null;

  panel.odswiez(stan, budynek, kafelek);

  // Panel całej osady. Liczony przy każdym odświeżeniu, bo obsada i zapasy
  // zmieniają się co dzień, a nieaktualne wąskie gardło myli bardziej niż jego brak.
  const bilans = policzBilans(stan, dane, (b) => swiat.mnoznikMiejsca(b));
  korki.odswiez(bilans);
  menuWozu.odswiez(stan, miejsceO(kraina, stan.miejsce ?? stanKrainy.biezace));
  uklad.odswiez({
    korki: bilans.zapasy.otwarte && !bilans.zapasy.zrobione,
    swieta: menuSwiat.odswiez(stan),
    wRece: trybBudowy ? dane.budynki[trybBudowy].nazwa : dane.wyprawy.find((w) => w.id === trybWyprawy)?.nazwa,
  });

  menuWypraw.odswiez(stan, bezczynneRece(stan).length, trybWyprawy);
  menuUlepszen.odswiez(stan);
  samouczek.odswiez(stan);
  kodeks.odswiez(stan.kodeks);
  podmien(guzikKodeksu, `${ikona("kodeks")}<span>Kodeks${stan.kodeks.length > 0 ? ` (${stan.kodeks.length})` : ""}</span>`);

  for (const [p, guzik] of guzikiPredkosci) {
    guzik.classList.toggle("wlaczony", stan.predkosc === p);
  }
}

function przycisk(tresc: string, dziala: (b: HTMLButtonElement) => void): HTMLButtonElement {
  const b = document.createElement("button");
  b.innerHTML = tresc;
  b.addEventListener("click", () => dziala(b));
  return b;
}

function ustawPredkosc(predkosc: StanGry["predkosc"]): void {
  stan.predkosc = predkosc;
  odswiezInterfejs();
}

const elPredkosc = document.querySelector<HTMLElement>("#predkosc")!;
const guzikiPredkosci = new Map<StanGry["predkosc"], HTMLButtonElement>();
for (const p of [0, 1, 2, 4] as StanGry["predkosc"][]) {
  const guzik = przycisk(p === 0 ? "Pauza" : `${p}×`, () => ustawPredkosc(p));
  guzikiPredkosci.set(p, guzik);
  elPredkosc.append(guzik);
}

// „Przeczytaj jeszcze raz" z zasady 3 wprowadzenia: dziecko, które zapomniało,
// po co tu przyszło, ma gdzie sprawdzić — i nie musi w tym celu zaczynać mapy
// od nowa.
const guzikDrogi = przycisk(`${ikona("droga")}<span>Droga</span>`, () => {
  ustawPredkosc(0);
  ekranKrainy.pokaz(miejsceO(kraina, stan.miejsce ?? stanKrainy.biezace), stanKrainy);
});

const guzikKodeksu = przycisk("", () => {
  kodeks.otworz();
});

const guzikDzwieku = przycisk("", () => {
  dzwieki.przelacz();
  pokazDzwiek();
});
function pokazDzwiek(): void {
  const graja = dzwieki.wlaczone();
  guzikDzwieku.innerHTML = `${ikona(graja ? "dzwiek" : "cisza")}<span>${graja ? "Dźwięk" : "Cisza"}</span>`;
}
pokazDzwiek();

elSterowanie.prepend(guzikDrogi, guzikKodeksu, guzikDzwieku);

const elMenuGry = document.querySelector<HTMLDetailsElement>("#menu-gry")!;
elMenuGry.querySelector("summary")!.innerHTML = `${ikona("menu")}<span>Menu</span>`;
const pytaONowa = "Na pewno? Tej osady już nie będzie";
elMenuGry.querySelector("div")!.append(
  przycisk("Pełny ekran", () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  }),
  // Osada zapisuje się sama, a to jest miejsce, do którego gracz chce móc wrócić.
  // Osada próbna nie dostaje tych guzików, bo nadpisałaby chwilę z prawdziwej gry.
  ...(probna ? [] : [
  przycisk("Zapamiętaj tę chwilę", () => {
    const wynik = zapiszGre(stan, true);
    powiedz(wynik.ok ? "Zapamiętane. W każdej chwili możesz tu wrócić." : wynik.powod);
  }),
  przycisk("Wróć do zapamiętanej", () => {
    const wynik = wczytajGre(true);
    if (wynik === null) return powiedz("Nie ma jeszcze zapamiętanej chwili.");
    if (!wynik.ok) return powiedz(wynik.powod);
    wynik.stan.predkosc = 0;
    wczytajStan(wynik.stan);
    powiedz("Osada jest znowu taka jak w zapamiętanej chwili.");
  }),
  ]),
  // Nowa osada zostaje na tym samym miejscu krainy. Losowa mapa wyrzucałaby
  // gracza z opowieści w środku zdania, a droga przez pięć miejsc żyje
  // w osobnym kluczu i „Nowej osady" nie kasuje. Pyta dwa razy, bo stara
  // osada znika od razu.
  przycisk("Nowa osada", (b) => {
    if (b.textContent !== pytaONowa) {
      b.textContent = pytaONowa;
      return;
    }
    elMenuGry.open = false;
    zacznijMiejsceOdNowa();
  }),
);
elMenuGry.addEventListener("toggle", () => {
  if (!elMenuGry.open) elMenuGry.querySelector("div")!.lastElementChild!.textContent = "Nowa osada";
});

function wczytajStan(nowy: StanGry): void {
  stan = nowy;
  if (stan.miejsce) ustawMiejsce(stan.miejsce);
  los = utworzLos(stan.ziarno);
  // Wczytana osada ma własny Kodeks i własny stan duchów — inaczej po wczytaniu
  // gra ogłaszałaby „nowy wpis" za każdy wpis z zapisu, a las świeciłby dalej.
  ostatnioWKodeksie = stan.kodeks.length;
  scena.pokazLeszego(stan.duchy.leszyBlokuje);
  trybBudowy = null;
  trybWyprawy = null;
  zaznaczony = null;
  zaznaczonyKafelek = null;
  nazbierane = 0;
  // Wczytana osada po pięciu latach od razu pokazuje podsumowanie — czas
  // po końcu sprintu nie płynie, więc nie ma ticku, który by je wywołał.
  juzPodsumowane = false;
  ekranKonca.ukryj();
  scena.odswiez();
  scena.pokazSwieto(trwajaceSwieto(stan, dane) !== null);
  odswiezInterfejs();
  sprawdzKoniec();
}

window.addEventListener("keydown", (zdarzenie) => {
  if (zdarzenie.key === "Escape") odloz();
  // Spacja wciska guzik, na którym stoi klawiatura, a pod ekranem do czytania czas stoi.
  const zajeta = ekranKrainy.czyWidoczny() || ekranKonca.czyWidoczny() || kodeks.czyOtwarty()
    || document.activeElement?.matches(":is(button, summary):focus-visible");
  if (zdarzenie.key === " " && !zajeta) {
    zdarzenie.preventDefault();
    ustawPredkosc(stan.predkosc === 0 ? 1 : 0);
  }
});

// Zapis wczytany po pięciu latach ma zobaczyć podsumowanie od razu.
sprawdzKoniec();

// Wprowadzenie na samym końcu, nad wszystkim: gracz najpierw czyta, dokąd
// przyszedł, a dopiero potem widzi mapę. Wczytana osada go nie dostaje.
if (wprowadzicWMiejsce && !ekranKonca.czyWidoczny()) {
  ekranKrainy.pokaz(miejsceO(kraina, stanKrainy.biezace), stanKrainy);
}

export type { Punkt };
