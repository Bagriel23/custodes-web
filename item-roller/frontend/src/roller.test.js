import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRollRequest,
  filterSources,
  formatResults,
  groupBatteries,
} from "./roller.js";

const settings = {
  batteries: 3,
  batteryCounts: {
    origin_feats: 1,
    general_feats: 2,
    mundane_items: 3,
    common_magic: 3,
    rare_magic: 1,
  },
  itemCounts: { common: 2, uncommon: 0, rare: 1, "very rare": 0, legendary: 0 },
  featCount: 2,
  featCategory: "origin",
  exclude: 4,
  seed: "42",
};

test("every roll sends the selected source IDs and repeat/seed settings to the correct endpoint", () => {
  const battery = buildRollRequest("battery", settings, [
    "XPHB",
    "CrookedMoon24",
  ]);
  assert.equal(battery.path, "/api/roll/battery");
  assert.deepEqual(battery.body, {
    batteries: 3,
    counts: {
      origin_feats: 1,
      general_feats: 2,
      mundane_items: 3,
      common_magic: 3,
      rare_magic: 1,
    },
    sources: ["XPHB", "CrookedMoon24"],
    exclude_last_rolls: 4,
    seed: 42,
    unique_across_batteries: true,
  });
  assert.deepEqual(buildRollRequest("items", settings, ["Pugilist2024"]), {
    path: "/api/roll/items",
    body: {
      sources: ["Pugilist2024"],
      exclude_last_rolls: 4,
      seed: 42,
      counts: { common: 2, uncommon: 0, rare: 1, "very rare": 0, legendary: 0 },
    },
  });
  assert.deepEqual(buildRollRequest("feats", settings, ["GrimHollowPG24"]), {
    path: "/api/roll/feats",
    body: {
      sources: ["GrimHollowPG24"],
      exclude_last_rolls: 4,
      seed: 42,
      count: 2,
      category: "origin",
    },
  });
});

test("clearing sources never turns into an unrestricted roll", () => {
  assert.throws(() => buildRollRequest("items", settings, []), /fonte/i);
});

test("invalid and empty counts cannot generate a roll", () => {
  assert.throws(
    () =>
      buildRollRequest("items", { ...settings, itemCounts: { common: -1 } }, [
        "XDMG",
      ]),
    /quantidade/i,
  );
  assert.throws(
    () =>
      buildRollRequest("items", { ...settings, itemCounts: { common: 0 } }, [
        "XDMG",
      ]),
    /quantidade/i,
  );
  assert.throws(
    () =>
      buildRollRequest("battery", { ...settings, batteries: 1.5 }, ["XPHB"]),
    /inteir/i,
  );
  assert.throws(
    () => buildRollRequest("feats", { ...settings, featCount: "" }, ["XPHB"]),
    /quantidade/i,
  );
  assert.throws(
    () => buildRollRequest("items", { ...settings, seed: "oops" }, ["XDMG"]),
    /semente/i,
  );
  assert.equal(
    buildRollRequest("items", { ...settings, seed: "" }, ["XDMG"]).body.seed,
    undefined,
  );
});

test("source search matches full titles, publishers and exact 5etools IDs regardless of accents or case", () => {
  const sources = [
    {
      source: "XPHB",
      name: "Player's Handbook (2024)",
      publisher: "Wizards of the Coast",
      kind: "official",
    },
    {
      source: "TalDoreiCampaignSettingReborn",
      name: "Tal’Dorei Campaign Setting Reborn",
      publisher: "Darrington Press",
      kind: "partnered",
    },
    {
      source: "GrimHollowPG24",
      name: "Grim Hollow: Player's Guide (2024)",
      publisher: "Ghostfire Gaming",
      kind: "partnered",
    },
  ];
  assert.deepEqual(
    filterSources(sources, "handbook", "all").map((s) => s.source),
    ["XPHB"],
  );
  assert.deepEqual(
    filterSources(sources, "GRIMHOLLOWpg24", "all").map((s) => s.source),
    ["GrimHollowPG24"],
  );
  assert.deepEqual(
    filterSources(sources, "darrington", "all").map((s) => s.source),
    ["TalDoreiCampaignSettingReborn"],
  );
  assert.equal(filterSources(sources, "", "official").length, 1);
  assert.equal(filterSources(sources, "", "partnered").length, 2);
});

test("copying results includes battery grouping and practical item details", () => {
  assert.equal(
    formatResults([
      {
        battery: 1,
        slot: "rare_magic",
        name: "Example Blade",
        source: "XDMG",
        rarity: "rare",
        price_gp: 4500,
        attunement: "Sim",
      },
      {
        battery: 2,
        slot: "origin_feats",
        name: "Lucky",
        source: "XPHB",
        category: "origin",
      },
    ]),
    "Bateria 1\n- Example Blade · Raro · XDMG · 4.500 PO · Sintonização: Sim\n\nBateria 2\n- Lucky · Origem · XPHB",
  );
});

test("history groups the saved finds by battery and slot, preserving order and older entries", () => {
  const origin = { battery: 2, name: "Alert", category: "origin" };
  const rare = { battery: 1, name: "Horn", slot: "rare_magic" };
  const second = { battery: 1, name: "Ring", rarity: "rare" };
  const unknown = { battery: 2, name: "Custom find", slot: "custom" };
  assert.deepEqual(groupBatteries([origin, rare, second, unknown]), [
    { id: 1, rows: [rare, second], slots: { rare_magic: [rare, second] } },
    {
      id: 2,
      rows: [origin, unknown],
      slots: { origin_feats: [origin], other: [unknown] },
    },
  ]);
  assert.deepEqual(groupBatteries([]), []);
});
