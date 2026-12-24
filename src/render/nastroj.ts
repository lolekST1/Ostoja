/**
 * Ostoja: wszystko, co się rusza, choć nic nie znaczy dla gry.
 *
 * Dym z kominów, śnieg i liście, cienie chmur, ptaki, ognisko w święto. Losuje
 * zwykłym `Math.random()`, bo symulacja o niczym stąd nie wie i nie ma wiedzieć.
 */

import Phaser from "phaser";

import type { Budynek, DefinicjaBudynku, PoraRoku, Punkt } from "../sim/typy.ts";
import { SKALA } from "./atlas.ts";
import { KOMINY } from "./budynki.ts";

const K = 32;
const NAD = 100000;

type Obraz = Phaser.GameObjects.Image;
type Emiter = Phaser.GameObjects.Particles.ParticleEmitter;

export class Nastroj {
  private kominy = new Map<string, Emiter>();
  private ognie: Obraz[] = [];
  private ognisko: { obraz: Obraz; blask: Obraz; iskry: Emiter } | null = null;
  private chmury: Obraz[] = [];
  private ptaki: Obraz[] = [];
  private doPtakow = 6000;
  private opad: Emiter | null = null;
  private pora: PoraRoku | null = null;
  private kadr = new Phaser.Geom.Rectangle();

  constructor(
    private scena: Phaser.Scene,
    private obraz: (nazwa: string, x: number, y: number) => Obraz,
  ) {
    for (let i = 0; i < 5; i++) {
      this.chmury.push(
        obraz("chmura", Math.random() * 1800 - 200, i * 330 - 100)
          .setScale((2 + Math.random() * 1.4) / SKALA)
          .setAlpha(0.42)
          .setDepth(NAD + 10),
      );
    }
  }

  private emiter(rysunek: string, ustawienia: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig): Emiter {
    const wzor = this.obraz(rysunek, 0, 0);
    const e = this.scena.add.particles(0, 0, wzor.texture.key, { frame: rysunek, ...ustawienia });
    wzor.destroy();
    return e;
  }

  // --- kominy ---------------------------------------------------------------

  komin(b: Budynek, pali: boolean): void {
    const otwor = KOMINY[b.typ];
    if (!otwor) return;
    let e = this.kominy.get(b.id);
    if (!e) {
      if (!pali) return;
      const ciemny = b.typ === "cegielnia";
      e = this.emiter("dym", {
        x: b.x * K + otwor[0],
        y: b.y * K + otwor[1],
        speedX: { min: 3, max: 9 },
        speedY: { min: -15, max: -8 },
        scale: { start: 0.12 / SKALA, end: (ciemny ? 1.15 : 0.8) / SKALA },
        alpha: { start: 0.62, end: 0 },
        rotate: { min: 0, max: 360 },
        lifespan: { min: 2600, max: 4200 },
        frequency: ciemny ? 330 : 620,
        tint: ciemny ? 0xb0a4a4 : 0xffffff,
      }).setDepth(NAD - 100);
      this.kominy.set(b.id, e);
    }
    if (e.emitting !== pali) e.emitting = pali;
  }

  zgasKomin(id: string): void {
    this.kominy.get(id)?.destroy();
    this.kominy.delete(id);
  }

  /** Obłok kurzu, gdy rusztowanie schodzi i zostaje gotowy dom. */
  kurz(b: Budynek, def: DefinicjaBudynku): void {
    const e = this.emiter("dym", {
      x: { min: b.x * K, max: (b.x + def.szerokosc) * K },
      y: (b.y + def.wysokosc) * K - 4,
      speedX: { min: -26, max: 26 },
      speedY: { min: -20, max: -4 },
      scale: { start: 0.4 / SKALA, end: 1.3 / SKALA },
      alpha: { start: 0.7, end: 0 },
      lifespan: 1100,
      tint: 0xe8d4ae,
      emitting: false,
    }).setDepth(NAD - 90);
    e.explode(22);
    this.scena.time.delayedCall(1300, () => e.destroy());
  }

  // --- leszy i święto -------------------------------------------------------

  ogniki(miejsca: Punkt[]): void {
    for (const o of this.ognie) o.destroy();
    this.ognie = miejsca.map(({ x, y }) =>
      this.obraz("blask", x, y)
        .setTint(0x7dff9c)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(NAD - 50),
    );
  }

  zapalOgnisko(x: number, y: number): void {
    if (this.ognisko) return;
    this.ognisko = {
      obraz: this.obraz("ognisko", x, y).setDepth(y),
      blask: this.obraz("blask", x, y - 8)
        .setTint(0xffa040)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(NAD - 60),
      iskry: this.emiter("platek", {
        x: { min: x - 6, max: x + 6 },
        y: y - 8,
        speedX: { min: -7, max: 9 },
        speedY: { min: -34, max: -16 },
        scale: { start: 0.6 / SKALA, end: 0 },
        lifespan: { min: 900, max: 1900 },
        frequency: 90,
        tint: [0xffd060, 0xff8a30, 0xfff0a0],
      }).setDepth(NAD - 55),
    };
  }

  zgasOgnisko(): void {
    if (!this.ognisko) return;
    for (const o of Object.values(this.ognisko)) o.destroy();
    this.ognisko = null;
  }

  // --- pogoda ---------------------------------------------------------------

  /** Płatki zimą, liście jesienią, a wiosną i latem pyłek i puch w słońcu. */
  ustawPore(pora: PoraRoku): void {
    if (pora === this.pora) return;
    this.pora = pora;
    const stary = this.opad;
    if (stary) {
      stary.stop();
      this.scena.time.delayedCall(7000, () => stary.destroy());
    }
    // Sypie się na cały kadr, a nie na całą mapę: tylu płatków by nie udźwignęła.
    const x = { onEmit: () => this.kadr.x + Math.random() * this.kadr.width * 1.1 - 40 };
    const y = { onEmit: () => this.kadr.y + (Math.random() * 1.1 - 0.15) * this.kadr.height };
    const wspolne = { x, y, lifespan: 6000 };
    const rodzaj = {
      zima: {
        rysunek: "platek", frequency: 26, tint: [0xffffff, 0xe6efff],
        speedX: { min: -14, max: -2 }, speedY: { min: 16, max: 34 },
        scale: { min: 0.45 / SKALA, max: 1.05 / SKALA },
      },
      jesien: {
        rysunek: "lisc", frequency: 210, tint: [0xe8842c, 0xf2b83a, 0xb8482a, 0xd8a030],
        speedX: { min: 8, max: 26 }, speedY: { min: 10, max: 24 }, rotate: { start: 0, end: 540 },
        scale: { min: 0.7 / SKALA, max: 1.2 / SKALA },
      },
      wiosna: {
        rysunek: "platek", frequency: 260, tint: [0xffe4ee, 0xffffff, 0xfff4b8],
        speedX: { min: 5, max: 16 }, speedY: { min: -3, max: 9 },
        scale: { min: 0.35 / SKALA, max: 0.7 / SKALA },
      },
      lato: {
        rysunek: "platek", frequency: 330, tint: [0xfff3b0, 0xffe27a],
        speedX: { min: -4, max: 10 }, speedY: { min: -9, max: 2 },
        scale: { min: 0.3 / SKALA, max: 0.6 / SKALA },
      },
    }[pora];
    const { rysunek, ...ustawienia } = rodzaj;
    this.opad = this.emiter(rysunek, {
      ...wspolne,
      ...ustawienia,
      alpha: { onEmit: () => 0, onUpdate: (_p, _k, t) => Math.sin(Math.min(1, t) * Math.PI) * 0.9 },
    }).setDepth(NAD + 20);
  }

  krok(ms: number, kadr: Phaser.Geom.Rectangle): void {
    this.kadr.setTo(kadr.x, kadr.y, kadr.width, kadr.height);
    const s = ms / 1000;
    const t = performance.now() / 1000;

    for (const ch of this.chmury) {
      ch.x += s * 9;
      if (ch.x > 1900) ch.setPosition(-700, Math.random() * 1300);
    }
    this.ognie.forEach((o, i) => {
      o.setAlpha(0.24 + 0.2 * Math.sin(t * 1.7 + i)).setScale((1 + 0.15 * Math.sin(t + i * 2)) / SKALA);
    });
    if (this.ognisko) {
      const m = 1 + Math.sin(t * 9) * 0.05 + Math.sin(t * 23) * 0.04;
      this.ognisko.blask.setScale((2.2 * m) / SKALA).setAlpha(0.42 * m);
    }

    // Klucz ptaków raz na jakiś czas przecina kadr. Zimą odleciały.
    this.doPtakow -= ms;
    if (this.doPtakow < 0 && this.ptaki.length === 0) {
      this.doPtakow = 16000 + Math.random() * 20000;
      if (this.pora !== "zima") {
        const y = kadr.y + kadr.height * (0.25 + Math.random() * 0.6);
        for (let i = 0; i < 5; i++) {
          const rzad = Math.ceil(i / 2);
          this.ptaki.push(
            this.obraz("ptak", kadr.x - 30 - rzad * 20, y + rzad * 13 * (i % 2 ? 1 : -1)).setDepth(NAD + 30),
          );
        }
      }
    }
    this.ptaki.forEach((p, i) => {
      p.x += s * 74;
      p.y -= s * 9;
      p.scaleY = (0.55 + 0.6 * Math.abs(Math.sin(t * 6 + i))) / SKALA;
    });
    if (this.ptaki.length > 0 && this.ptaki.every((p) => p.x > kadr.right + 40)) {
      for (const p of this.ptaki) p.destroy();
      this.ptaki = [];
    }
  }
}
