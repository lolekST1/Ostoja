/**
 * Ostoja — wpisywanie treści do panelu tylko wtedy, gdy jest inna niż była.
 *
 * Interfejs odświeża się po każdym dniu gry, a zwykle nic się w nim nie zmienia.
 * Bez tego sprawdzenia panele budowały się od zera co cztery sekundy, gubiły
 * przewinięcie i zapominały pytanie „Na pewno?” w pół kliknięcia.
 */

const ostatnio = new WeakMap<Element, string>();

export function podmien(el: Element, html: string): void {
  if (ostatnio.get(el) === html) return;
  ostatnio.set(el, html);
  el.innerHTML = html;
}
