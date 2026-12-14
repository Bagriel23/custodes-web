export const rarities = ["Comum", "Incomum", "Raro", "Muito raro", "Lendário", "Artefato"] as const;
export type Rarity = typeof rarities[number];
export const orderPrices = { Comum: 1125, Incomum: 4500, Raro: 13500, "Muito raro": 90000 };
export type OrderRarity = keyof typeof orderPrices;
export const tradeRates: Record<Rarity, number> = { Comum: 5, Incomum: 10, Raro: 15, "Muito raro": 20, Lendário: 25, Artefato: 50 };
export const meeboStock = [
  { rarity: "Comuns", count: 10 }, { rarity: "Incomuns", count: 8 }, { rarity: "Raros", count: 6 },
  { rarity: "Muito raros", count: 0 }, { rarity: "Lendários", count: 0 },
];
export const orderRarities = Object.keys(orderPrices) as OrderRarity[];

export function parseGold(raw: string, blankIsZero = false): number | null {
  const text = raw.trim();
  if (!text && blankIsZero) return 0;
  const grouped = /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(text);
  const simple = /^\d+(?:[.,]\d+)?$/.test(text);
  if (!grouped && !simple) return null;
  const amount = Number((grouped ? text.replaceAll(".", "") : text).replace(",", "."));
  return Number.isFinite(amount) && amount <= Number.MAX_SAFE_INTEGER ? amount : null;
}

export function gold(amount: number) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 8 }).format(amount) + " PO";
}

export type MeeboItem = { key: number; name: string; magic: string; base: string; coupon: boolean; discount: string };
export type Trade = { key: number; name: string; rarity: Rarity; consumable: boolean; spent: boolean };
export type Quote = { lines: string[]; total?: number; issue?: string };

export function meeboQuote(items: MeeboItem[], previous: number): Quote {
  const lines: string[] = [];
  let total = 0;
  if (!Number.isInteger(previous) || previous < 0 || previous + items.length > 10)
    return { lines, issue: "O ciclo permite até dez itens diferentes por jogador, somando os já comprados." };
  const names = new Set<string>();
  for (const item of items) {
    const name = item.name.trim();
    const identity = name.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
    if (!name) return { lines, issue: "Informe o nome de cada item conforme o anúncio do Meebo." };
    if (names.has(identity)) return { lines, issue: "Cada item deve ser diferente. Confira os nomes repetidos." };
    names.add(identity);
    const magic = parseGold(item.magic);
    const base = parseGold(item.base, true);
    const discount = item.coupon ? parseGold(item.discount) : 0;
    if (magic === null || base === null || discount === null || magic <= 0 || (item.coupon && discount <= 0))
      return { lines, issue: "Confira os valores em PO. Informe o preço anunciado e, se usar cupom, o abatimento da peça." };
    const value = magic + base - discount;
    if (value < 0) return { lines, issue: "O abatimento informado supera o preço dessa peça. Confira as condições do cupom." };
    lines.push(name + " · " + gold(magic) + " de magia + " + gold(base) + " de equipamento" + (item.coupon ? " − " + gold(discount) + " de um cupom" : "") + " = " + gold(value));
    total += value;
  }
  return { total, lines };
}

export function benicioQuote(name: string, rarity: OrderRarity, baseText: string, trades: Trade[]): Quote & { percent: number; subtotal?: number } {
  let percent = 0;
  const lines: string[] = [];
  const base = parseGold(baseText, true);
  if (base === null) return { lines, percent, issue: "Informe um valor de equipamento válido em PO." };
  const subtotal = orderPrices[rarity] + base;
  for (const item of trades) {
    if (!item.name.trim()) return { lines, percent, subtotal, issue: "Identifique cada item que será entregue." };
    if (rarities.indexOf(item.rarity) < rarities.indexOf(rarity))
      return { lines, percent, subtotal, issue: "“" + item.name.trim() + "” tem raridade inferior à encomenda." };
    if (item.consumable || item.spent)
      return { lines, percent, subtotal, issue: "“" + item.name.trim() + "” não pode ser entregue. Benício recusa consumíveis e itens com cargas que não recarregam." };
    const rate = tradeRates[item.rarity];
    percent += rate;
    lines.push(item.name.trim() + " · " + item.rarity + " · " + rate + "%");
  }
  if (percent >= 100) return { lines, percent, subtotal, issue: "A soma atingiu " + percent + "%. A regra não informa como fechar uma encomenda nessa faixa. Confirme o preço com a equipe." };
  if (!name.trim()) return { lines, percent, subtotal, issue: "Informe o item que deseja encomendar." };
  return { lines, percent, subtotal, total: subtotal * (100 - percent) / 100 };
}
