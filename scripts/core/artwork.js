import { MODULE_ID } from "../constants.js";

export function packs() {
  if (!globalThis.game?.user?.isGM) return [];
  return Array.from(game.packs?.values?.() ?? []).filter(p =>
    p.documentName === "Actor" && p.visible !== false && p.collection);
}

export function preferences() {
  const sources = packs();
  const saved = globalThis.game?.user?.isGM ? game.settings?.get?.(MODULE_ID, "artwork") : null;
  const ids = saved?.ids ?? sources.filter(p =>
    /^pf2e\..*(bestiary|monster-core|draconic-codex)|^pf2e-tokens-/.test(p.collection)
  ).map(p => p.collection);
  return { auto: saved?.auto !== false, ids, selected: sources.filter(p => ids.includes(p.collection)) };
}

const normalize = s => String(s ?? "").normalize("NFKD").toLowerCase()
  .replace(/\p{M}/gu,"").replace(/[^\p{L}\d]+/gu," ").trim();

export async function catalogue(selected) {
  const rows = [], failed = [];
  for (const pack of selected) {
    try {
      const index = await pack.getIndex({ fields: ["system.traits.value","system.traits.size.value","system.details.level.value"] });
      for (const entry of index.values()) {
        if (entry.type !== "npc") continue;
        const raw = entry.system?.traits?.value;
        const traits = Array.isArray(raw) ? raw : [];
        rows.push({ pack, entry, traits, name: normalize(entry.name),
          search: normalize([entry.name, ...traits, pack.title, pack.collection].join(" ")) });
      }
    } catch (error) {
      failed.push(pack.title || pack.collection);
      console.warn(MODULE_ID, pack.collection, error);
    }
  }
  return { rows, failed };
}

export function rank(rows, identity, query = "", matchesOnly = false) {
  const name = normalize(identity.name);
  const words = name.split(" ").filter(w => w.length >= 4 && !["creature","kreatur","the"].includes(w));
  const terms = normalize(query).split(" ");
  const sub = new Set([...(identity.resolvedSubtypes ?? []), ...(identity.subtypes ?? [])]);
  const traits = new Set(identity.traits);
  const results = [];
  for (const r of rows) {
    if (query && !terms.every(t => r.search.includes(t))) continue;
    const sameCategory = r.traits.includes(identity.category);
    if (matchesOnly && identity.category && !sameCategory && r.traits.length && name !== r.name) continue;
    const exact = name && !["creature","kreatur"].includes(name) && name === r.name;
    let score = exact ? 1000 : words.some(w => r.name.split(" ").includes(w)) ? 65 : 0;
    for (const tag of r.traits) {
      if (sub.has(tag)) score += 80;
      else if (tag === identity.category) score += 35;
      else if (traits.has(tag) && !["common","uncommon","rare","unique","mythic"].includes(tag)) score += 15;
    }
    // A shared trait such as "cold" should not turn an ice dragon into an ice cat.
    const match = Boolean(exact) || (score >= 35 && (!identity.category || sameCategory || !r.traits.length));
    if (sameCategory) score += 100;
    if (r.entry.system?.traits?.size?.value === identity.size) score += 6;
    score += Math.max(0, 5 - Math.abs((r.entry.system?.details?.level?.value ?? -99) - identity.level)) || 0;
    if (!matchesOnly || match) results.push({ ...r, score, match });
  }
  return results.sort((a,b) => b.score - a.score || a.name.localeCompare(b.name));
}

function image(path) {
  return typeof path === "string" && !/(?:^|\/)(?:mystery-man|mystery-person|mystery-creature|item-bag|default-icons\/npc)\./i.test(path)
    && !/^(?:javascript|data):/i.test(path) && /\.(?:webp|png|jpe?g|avif|gif|svg)(?:[?#].*)?$/i.test(path) ? path : null;
}

export function artSource(art) {
  const img = image(art?.img);
  const src = image(art?.prototypeToken?.texture?.src);
  if (!img && !src) return {};
  const texture = { src: src || img };
  const token = art.prototypeToken;
  for (const key of ["scaleX","scaleY"]) {
    if (src && Number.isFinite(token.texture[key])) texture[key] = token.texture[key];
  }
  const subject = token?.ring?.subject;
  const ring = src && token.ring?.enabled && image(subject?.texture)
    ? { enabled: true, subject: { texture: subject.texture, scale: Number.isFinite(subject.scale) ? subject.scale : 1 } }
    : { enabled: false };
  return { img: img || src, prototypeToken: { texture, ring } };
}

// Read the prepared Actor so that art applied by the system and active modules is included.
export async function resolveArt({ pack, entry }) {
  try {
    const actor = await pack.getDocument(entry._id);
    const art = artSource(actor);
    if (!art.img) return null;
    return { ...art, name: entry.name, id: pack.collection, label: pack.title || pack.collection };
  } catch (error) {
    console.warn(MODULE_ID, pack.collection, entry._id, error);
    return null;
  }
}

// One resolver per editor and source selection. Cache image metadata only, never Actors.
export function artworkResolver(limit = 96) {
  const cache = new Map();
  return row => {
    const key = JSON.stringify([row.pack.collection, row.entry._id]);
    const hit = cache.get(key);
    if (hit) cache.delete(key);
    const task = hit ?? resolveArt(row).then(art => {
      if (!art && cache.get(key) === task) cache.delete(key);
      return art;
    });
    cache.set(key, task);
    if (cache.size > limit) cache.delete(cache.keys().next().value);
    return task;
  };
}

export async function suggest(rows, identity, resolve = resolveArt) {
  for (const row of rank(rows, identity, "", true).slice(0, 12)) {
    const art = await resolve(row);
    if (art) return art;
  }
  return null;
}
