export const RARITY_LABELS = {
  none: "Mundano",
  common: "Comum",
  uncommon: "Incomum",
  rare: "Raro",
  "very rare": "Muito raro",
  legendary: "Lendário",
  artifact: "Artefato",
};

export const CATEGORY_LABELS = {
  origin: "Origem",
  general: "Geral",
  "epic-boon": "Dádiva épica",
  "fighting-style": "Estilo de luta",
};

export const BATTERY_SLOTS = {
  origin_feats: "Talentos de origem",
  general_feats: "Talentos gerais",
  mundane_items: "Equipamento mundano",
  common_magic: "Itens mágicos comuns",
  rare_magic: "Itens mágicos raros",
};

export const number = (value) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value);

function integer(value, label, minimum = 0) {
  if (
    String(value).trim() === "" ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) < minimum
  ) {
    throw new Error(
      `${label}: informe uma quantidade inteira ${minimum ? "maior que zero" : "igual ou maior que zero"}.`,
    );
  }
  return Number(value);
}

export function buildRollRequest(mode, settings, sources) {
  if (!sources.length)
    throw new Error("Selecione pelo menos uma fonte para sortear.");
  const body = {
    sources,
    exclude_last_rolls: integer(settings.exclude, "Histórico"),
  };
  if (String(settings.seed).trim() !== "") {
    const seed = Number(settings.seed);
    if (!Number.isSafeInteger(seed))
      throw new Error("A semente deve ser um número inteiro.");
    body.seed = seed;
  }
  if (mode === "feats") {
    body.count = integer(settings.featCount, "Quantidade de talentos", 1);
    body.category = settings.featCategory;
  } else {
    const counts =
      mode === "battery" ? settings.batteryCounts : settings.itemCounts;
    body.counts = Object.fromEntries(
      Object.entries(counts).map(([key, count]) => [
        key,
        integer(count, "Quantidade"),
      ]),
    );
    if (!Object.values(body.counts).some(Boolean))
      throw new Error("Informe uma quantidade maior que zero para sortear.");
    if (mode === "battery") {
      body.batteries = integer(settings.batteries, "Baterias", 1);
      body.unique_across_batteries = true;
    }
  }
  return { path: `/api/roll/${mode}`, body };
}

const normalize = (value) =>
  String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function filterSources(sources, query, kind) {
  const words = normalize(query).trim().split(/\s+/);
  return sources.filter(
    (source) =>
      (kind === "all" || source.kind === kind) &&
      words.every((word) =>
        normalize(
          `${source.source} ${source.name} ${source.publisher}`,
        ).includes(word),
      ),
  );
}

export function formatResults(results) {
  let battery;
  const lines = [];
  for (const result of results) {
    if (result.battery && result.battery !== battery) {
      if (lines.length) lines.push("");
      lines.push(`Bateria ${result.battery}`);
      battery = result.battery;
    }
    const details = [
      result.name,
      RARITY_LABELS[result.rarity] || CATEGORY_LABELS[result.category],
      result.source,
    ];
    if (result.price_gp != null) details.push(`${number(result.price_gp)} PO`);
    if (result.attunement && result.attunement !== "Não")
      details.push(`Sintonização: ${result.attunement}`);
    lines.push(`- ${details.filter(Boolean).join(" · ")}`);
  }
  return lines.join("\n");
}

export const MODES = {
  battery: "Bateria completa",
  items: "Itens",
  feats: "Talentos",
};

const legacySlots = {
  origin: "origin_feats",
  general: "general_feats",
  "fighting-style": "origin_feats",
  none: "mundane_items",
  common: "common_magic",
  rare: "rare_magic",
};

export function groupBatteries(rows) {
  const groups = new Map();
  for (const row of rows) {
    const id = Number(row.battery) || 1;
    const slot = row.slot ?? legacySlots[row.category ?? row.rarity];
    const key = Object.hasOwn(BATTERY_SLOTS, slot) ? slot : "other";
    if (!groups.has(id)) groups.set(id, { id, rows: [], slots: {} });
    const group = groups.get(id);
    group.rows.push(row);
    (group.slots[key] ??= []).push(row);
  }
  return [...groups.values()].sort((a, b) => a.id - b.id);
}
