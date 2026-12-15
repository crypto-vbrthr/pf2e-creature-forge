import { artSource } from "./artwork.js";
import { normalizeBlueprintLocks } from "./blueprint-controls.js";
import { deepClone } from "./clone.js";
import { validateBlueprint } from "./validator.js";
import { resolveAttackNameKey } from "./attack-localization.js";
import { MODULE_VERSION } from "../constants.js";
import { localize } from "../i18n.js";
import { abilityAreaTemplateInline, abilityInteractionInline, abilityMechanicsLabel } from "../ability-presentation.js";

function localizeAttackName(attack) {
  const nameKey = resolveAttackNameKey(attack);
  return nameKey ? localize(nameKey, attack?.name ?? "Strike") : String(attack?.name ?? "Strike");
}

function compileMeleeItem(attack) {
  const damageId = `cf-${String(attack.id ?? "attack").replace(/[^a-z0-9-]/gi, "-").toLowerCase()}`;
  return {
    name: localizeAttackName(attack),
    type: "melee",
    img: "systems/pf2e/icons/default-icons/melee.svg",
    system: {
      attack: { value: "" },
      attackEffects: { value: [] },
      bonus: { value: Number(attack.attack.value) },
      damageRolls: {
        [damageId]: {
          damage: String(attack.damage.formula),
          damageType: String(attack.damage.type ?? "bludgeoning")
        }
      },
      description: { value: "" },
      publication: { title: "PF2E Creature Forge", authors: "", license: "ORC", remaster: true },
      range: attack.kind === "ranged" ? Number(attack.range ?? 60) : null,
      rules: [],
      slug: null,
      traits: { value: [...new Set(attack.traits ?? [])] }
    },
    flags: {
      "pf2e-creature-forge": {
        attackId: attack.id,
        profile: attack.profile,
        attackRank: attack.attack.rank,
        damageRank: attack.damage.rank
      }
    }
  };
}


const localizeKey = localize;

function abilityActionType(ability) {
  if (ability?.type === "reaction") return "reaction";
  if (ability?.type === "free") return "free";
  if (ability?.type === "passive") return "passive";
  return "action";
}

function escapeAttribute(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}


function interactionRuntimeBlock(ability, { actorUuid = null, interactionRuntimeAvailable = false, renderForChat = false, includeShareButton = true } = {}) {
  const interactions = ability?.interactions ?? [];
  const rows = interactions.map((interaction, interactionIndex) => {
    const inline = abilityInteractionInline(interaction);
    if (!inline) return null;
    const mode = renderForChat ? "inline" : String(interaction?.mode ?? "inline");
    if (mode === "chat" && interactionRuntimeAvailable && actorUuid) {
      const label = localizeKey(interaction?.requestLabelKey ?? interaction?.labelKey, interaction?.requestLabel ?? interaction?.label ?? localizeKey("PF2E_CREATURE_FORGE.Action.SendInteractionToChat", "Send to chat"));
      return `<button type="button" class="pf2e-creature-forge-chat-interaction" data-cf-actor-uuid="${escapeAttribute(actorUuid)}" data-cf-ability-id="${escapeAttribute(ability?.id)}" data-cf-interaction-index="${interactionIndex}" title="${escapeAttribute(label)}" aria-label="${escapeAttribute(label)}"><i class="fa-solid fa-comment-dots"></i><span>${escapeAttribute(label)}</span></button>`;
    }
    return `<span class="pf2e-creature-forge-inline-interaction">${inline}</span>`;
  }).filter(Boolean);

  const shareLabel = localizeKey("PF2E_CREATURE_FORGE.Action.SendAbilityToChat", "Send ability to chat");
  const share = !renderForChat && includeShareButton && ability?.shareToChat !== false && interactionRuntimeAvailable && actorUuid
    ? `<button type="button" class="pf2e-creature-forge-share-ability" data-cf-actor-uuid="${escapeAttribute(actorUuid)}" data-cf-ability-id="${escapeAttribute(ability?.id)}" title="${escapeAttribute(shareLabel)}" aria-label="${escapeAttribute(shareLabel)}"><i class="fa-solid fa-message"></i><span>${escapeAttribute(shareLabel)}</span></button>`
    : "";

  if (!rows.length && !share) return "";
  const label = localizeKey("PF2E_CREATURE_FORGE.Editor.InteractiveActions", "Interactive actions");
  return `<div class="pf2e-creature-forge-interactions"><strong>${escapeAttribute(label)}:</strong><div class="pf2e-creature-forge-interaction-controls">${rows.join("")}${share}</div></div>`;
}

function effectTimingLabel(timing) {
  const keyByTiming = {
    "after-use": "PF2E_CREATURE_FORGE.Runtime.Timing.AfterUse",
    "trigger": "PF2E_CREATURE_FORGE.Runtime.Timing.Trigger",
    "failed-save": "PF2E_CREATURE_FORGE.Runtime.Timing.FailedSave",
    "on-hit": "PF2E_CREATURE_FORGE.Runtime.Timing.OnHit",
    "on-success": "PF2E_CREATURE_FORGE.Runtime.Timing.OnSuccess",
    "always": "PF2E_CREATURE_FORGE.Runtime.Timing.Always",
    "rebirth": "PF2E_CREATURE_FORGE.Runtime.Timing.Rebirth"
  };
  const key = keyByTiming[String(timing ?? "")];
  return key ? localizeKey(key, timing) : String(timing ?? "");
}

function effectRuntimeLine({ ability, application, applicationIndex, resource, runtimeLink, actorUuid, runtimeAvailable, renderForChat = false }) {
  const effectName = localizeKey(resource?.nameKey, resource?.definition?.name ?? resource?.name ?? application.ref);
  const linked = runtimeLink?.primaryUuid
    ? `@UUID[${runtimeLink.primaryUuid}]{${effectName}}`
    : `<span class="pf2e-creature-forge-effect-name">${effectName}</span>`;
  const applyLabel = localizeKey("PF2E_CREATURE_FORGE.Action.ApplyEffect", "Apply effect");
  const timingLabel = effectTimingLabel(application?.timing);
  const timing = timingLabel
    ? `<span class="pf2e-creature-forge-effect-timing"><i class="fa-regular fa-clock"></i> ${escapeAttribute(timingLabel)}</span>`
    : "";
  const dragLabel = localizeKey("PF2E_CREATURE_FORGE.Action.DragEffect", "Click to apply to selected targets, or drag onto a token");
  const draggable = renderForChat && runtimeAvailable && actorUuid;
  const button = runtimeAvailable && actorUuid
    ? `<button type="button" class="pf2e-creature-forge-apply-effect${draggable ? " pf2e-creature-forge-drag-effect" : ""}"${draggable ? ' draggable="true"' : ""} data-cf-actor-uuid="${escapeAttribute(actorUuid)}" data-cf-ability-id="${escapeAttribute(ability?.id)}" data-cf-effect-ref="${escapeAttribute(application.ref)}" data-cf-application-index="${applicationIndex}"${draggable && runtimeLink?.primaryUuid ? ` data-cf-effect-item-uuid="${escapeAttribute(runtimeLink.primaryUuid)}"` : ""} title="${escapeAttribute(draggable ? dragLabel : applyLabel)}" aria-label="${escapeAttribute(draggable ? dragLabel : applyLabel)}"><i class="fa-solid fa-wand-magic-sparkles"></i><span>${escapeAttribute(draggable ? effectName : applyLabel)}</span></button>`
    : "";
  // The chat card uses the effect itself as an actionable, draggable button.
  // The NPC item sheet retains the existing item link and Apply control.
  const reference = renderForChat && draggable ? "" : `<span class="pf2e-creature-forge-effect-reference"><i class="fa-solid fa-sparkles"></i>${linked}</span>`;
  return `<span class="pf2e-creature-forge-runtime-effect">${reference}${timing}${button}</span>`;
}

export function buildAbilityDescription(ability, effectResources = new Map(), {
  runtimeLinks = {}, actorUuid = null, runtimeAvailable = false, interactionRuntimeAvailable = false, renderForChat = false, includeShareButton = true
} = {}) {
  const description = localizeKey(ability?.descriptionKey, ability?.description ?? "");
  const mechanics = abilityMechanicsLabel(ability);
  const mechanicsNote = mechanics ? `<div class="pf2e-creature-forge-ability-mechanics"><strong>${localizeKey("PF2E_CREATURE_FORGE.Signature.Mechanics", "Mechanics")}:</strong> ${escapeAttribute(mechanics)}</div>` : "";
  const areaTemplate = abilityAreaTemplateInline(ability);
  const areaTemplateNote = areaTemplate
    ? `<div class="pf2e-creature-forge-area-template"><strong>${localizeKey("PF2E_CREATURE_FORGE.Signature.AreaTemplate", "Area template")}:</strong> ${areaTemplate}</div>`
    : "";
  const effectApplications = (ability?.applications ?? [])
    .map((application, applicationIndex) => ({ application, applicationIndex }))
    .filter(({ application }) => application.type === "effect" && application.ref);
  let effectNote = "";
  if (effectApplications.length) {
    const lines = effectApplications.map(({ application, applicationIndex }) => {
      const resource = effectResources.get(application.ref);
      if (!resource) return null;
      return effectRuntimeLine({
        ability,
        application,
        applicationIndex,
        resource,
        runtimeLink: runtimeLinks?.[resource.id] ?? runtimeLinks?.[application.ref] ?? null,
        actorUuid,
        runtimeAvailable,
        renderForChat
      });
    }).filter(Boolean);
    if (lines.length) {
      effectNote = `<div class="pf2e-creature-forge-linked-effects"><strong>${localizeKey("PF2E_CREATURE_FORGE.Editor.LinkedEffects", "Linked effects")}:</strong><div>${lines.join("")}</div></div>`;
    }
  }
  const interactionNote = interactionRuntimeBlock(ability, { actorUuid, interactionRuntimeAvailable, renderForChat, includeShareButton });
  return `${description ? `<p>${description}</p>` : ""}${mechanicsNote}${areaTemplateNote}${effectNote}${interactionNote}`;
}

function compileAbilityItem(ability, effectResources = new Map()) {
  const name = localizeKey(ability?.nameKey, ability?.name ?? ability?.contentId ?? "Ability");
  const actionType = abilityActionType(ability);
  return {
    name,
    type: "action",
    img: ability?.img ?? (actionType === "reaction" ? "systems/pf2e/icons/actions/Reaction.webp" : actionType === "free" ? "systems/pf2e/icons/actions/FreeAction.webp" : actionType === "passive" ? "systems/pf2e/icons/actions/Passive.webp" : "systems/pf2e/icons/actions/OneAction.webp"),
    system: {
      actionType: { value: actionType },
      actions: { value: actionType === "action" ? Number(ability?.actionCost ?? 1) : null },
      category: ability?.category ?? "offensive",
      description: { value: buildAbilityDescription(ability, effectResources) },
      publication: { title: "PF2E Creature Forge", authors: "", license: "ORC", remaster: true },
      rules: [],
      slug: null,
      traits: { value: [...new Set(ability?.traits ?? [])], rarity: "common" }
    },
    flags: {
      "pf2e-creature-forge": {
        abilityId: ability?.id,
        contentId: ability?.contentId,
        family: ability?.family ?? null,
        powerCost: Number(ability?.powerCost ?? 0),
        signature: deepClone(ability?.signature ?? null),
        mechanics: deepClone(ability?.mechanics ?? null),
        source: deepClone(ability?.source ?? {}),
        applications: deepClone(ability?.applications ?? []),
        interactions: deepClone(ability?.interactions ?? []),
        shareToChat: ability?.shareToChat !== false
      }
    }
  };
}


function afflictionTypeLabel(type) {
  const key = `PF2E_CREATURE_FORGE.AfflictionType.${String(type ?? "disease")}`;
  return localizeKey(key, String(type ?? "disease"));
}

function afflictionTriggerLabel(trigger) {
  const map = {
    "on-use": "PF2E_CREATURE_FORGE.Runtime.AfflictionTrigger.OnUse",
    "on-hit": "PF2E_CREATURE_FORGE.Runtime.AfflictionTrigger.OnHit",
    "on-damage": "PF2E_CREATURE_FORGE.Runtime.AfflictionTrigger.OnDamage",
    "failed-save": "PF2E_CREATURE_FORGE.Runtime.AfflictionTrigger.FailedSave",
    "critical-failure": "PF2E_CREATURE_FORGE.Runtime.AfflictionTrigger.CriticalFailure",
    manual: "PF2E_CREATURE_FORGE.Runtime.AfflictionTrigger.Manual"
  };
  return localizeKey(map[String(trigger ?? "manual")] ?? map.manual, String(trigger ?? "manual"));
}

function afflictionApplicationLabel(application) {
  const map = {
    automatic: "PF2E_CREATURE_FORGE.Runtime.AfflictionApplication.Automatic",
    prompt: "PF2E_CREATURE_FORGE.Runtime.AfflictionApplication.Prompt",
    manual: "PF2E_CREATURE_FORGE.Runtime.AfflictionApplication.Manual"
  };
  return localizeKey(map[String(application ?? "manual")] ?? map.manual, String(application ?? "manual"));
}

export function buildAfflictionDescription(resource, { actorUuid = null, runtimeAvailable = false, binding = null } = {}) {
  const definition = resource?.definition ?? {};
  const description = localizeKey(resource?.descriptionKey, resource?.description ?? definition?.description ?? "");
  const applyLabel = localizeKey("PF2E_CREATURE_FORGE.Action.ApplyAffliction", "Apply affliction");
  const type = afflictionTypeLabel(definition?.afflictionType);
  const button = runtimeAvailable && actorUuid
    ? `<button type="button" class="pf2e-creature-forge-apply-affliction" data-cf-actor-uuid="${escapeAttribute(actorUuid)}" data-cf-affliction-ref="${escapeAttribute(resource?.id)}" title="${escapeAttribute(applyLabel)}"><i class="fa-solid fa-biohazard"></i><span>${applyLabel}</span></button>`
    : "";
  let delivery = "";
  if (binding?.mode === "hosted" && binding.hostItemUuid) {
    const label = localizeKey("PF2E_CREATURE_FORGE.Runtime.AfflictionDelivery", "Delivery");
    const trigger = afflictionTriggerLabel(binding.delivery?.trigger);
    const application = afflictionApplicationLabel(binding.delivery?.application);
    const hostName = escapeAttribute(binding.hostName ?? binding.delivery?.hostId ?? "Host");
    const verified = binding.verified === true || binding.status === "verified"
      ? ` <span class="pf2e-creature-forge-affliction-binding-ok"><i class="fa-solid fa-circle-check"></i> ${escapeAttribute(localizeKey("PF2E_CREATURE_FORGE.Runtime.AfflictionReferenceVerified", "Linked"))}</span>`
      : "";
    delivery = `<div class="pf2e-creature-forge-affliction-delivery"><strong>${label}:</strong> @UUID[${binding.hostItemUuid}]{${hostName}} <span>${escapeAttribute(trigger)} · ${escapeAttribute(application)}</span>${verified}</div>`;
  } else if (binding?.status && !["manual", "verified"].includes(binding.status)) {
    const warning = localizeKey("PF2E_CREATURE_FORGE.Runtime.AfflictionReferenceFailed", "Automatic delivery could not be linked. Manual application remains available.");
    delivery = `<div class="pf2e-creature-forge-affliction-delivery warning"><i class="fa-solid fa-triangle-exclamation"></i> ${escapeAttribute(warning)}</div>`;
  } else if (resource?.delivery?.mode === "manual" || binding?.mode === "manual") {
    delivery = `<div class="pf2e-creature-forge-affliction-delivery"><strong>${localizeKey("PF2E_CREATURE_FORGE.Runtime.AfflictionDelivery", "Delivery")}:</strong> ${escapeAttribute(afflictionTriggerLabel("manual"))}</div>`;
  }
  return `${description ? `<p>${description}</p>` : ""}${delivery}<div class="pf2e-creature-forge-affliction-runtime"><span class="pf2e-creature-forge-affliction-type"><i class="fa-solid fa-biohazard"></i> ${escapeAttribute(type)}</span>${button}</div>`;
}

const AFFLICTION_HOST_BLOCK_START = "<!-- pf2e-creature-forge:host-afflictions:start -->";
const AFFLICTION_HOST_BLOCK_END = "<!-- pf2e-creature-forge:host-afflictions:end -->";

export function stripAfflictionHostBlock(current = "") {
  let value = String(current ?? "");
  const start = value.indexOf(AFFLICTION_HOST_BLOCK_START);
  const end = value.indexOf(AFFLICTION_HOST_BLOCK_END);
  if (start >= 0 && end >= start) {
    value = `${value.slice(0, start)}${value.slice(end + AFFLICTION_HOST_BLOCK_END.length)}`;
  }
  // Migration cleanup for 0.4.2-0.5.1 descriptions, which used an unmarked
  // nested div. The generator currently creates at most one hosted Affliction,
  // so consume the complete legacy wrapper rather than the first inner row only.
  value = value.replace(/<div class="pf2e-creature-forge-host-afflictions"[^>]*>[\s\S]*?<\/div>\s*<\/div>/g, "");
  return value.trim();
}

export function extractAfflictionHostBlock(current = "") {
  const value = String(current ?? "");
  const start = value.indexOf(AFFLICTION_HOST_BLOCK_START);
  const end = value.indexOf(AFFLICTION_HOST_BLOCK_END, start >= 0 ? start : 0);
  if (start < 0 || end < start) return "";
  return value.slice(start, end + AFFLICTION_HOST_BLOCK_END.length);
}

export function preserveAfflictionHostBlock(current = "", replacement = "") {
  const block = extractAfflictionHostBlock(current);
  const cleanReplacement = stripAfflictionHostBlock(replacement);
  return block ? `${cleanReplacement}${block}` : cleanReplacement;
}

export function buildAfflictionHostDescription(current = "", linked = []) {
  const stripped = stripAfflictionHostBlock(current);
  if (!linked.length) return stripped;
  const title = localizeKey("PF2E_CREATURE_FORGE.Runtime.TransmitsAffliction", "Transmits affliction");
  const rows = linked.map(({ binding, resource }) => {
    const name = localizeKey(resource?.nameKey, resource?.definition?.name ?? resource?.name ?? binding.afflictionRef);
    const trigger = afflictionTriggerLabel(binding.delivery?.trigger);
    const application = afflictionApplicationLabel(binding.delivery?.application);
    const link = binding.templateUuid ? `@UUID[${binding.templateUuid}]{${name}}` : escapeAttribute(name);
    return `<div><i class="fa-solid fa-biohazard"></i> ${link} <span>${escapeAttribute(trigger)} · ${escapeAttribute(application)}</span></div>`;
  }).join("");
  const block = `${AFFLICTION_HOST_BLOCK_START}<div class="pf2e-creature-forge-host-afflictions"><strong>${title}:</strong>${rows}</div>${AFFLICTION_HOST_BLOCK_END}`;
  return `${stripped}${stripped ? "" : ""}${block}`;
}

function compileAfflictionItem(resource) {
  const definition = resource?.definition ?? {};
  const name = localizeKey(resource?.nameKey, definition?.name ?? resource?.name ?? resource?.id ?? "Affliction");
  return {
    name,
    type: "action",
    img: definition?.img ?? "icons/svg/biohazard.svg",
    system: {
      actionType: { value: "passive" },
      actions: { value: null },
      category: "offensive",
      description: { value: buildAfflictionDescription(resource) },
      publication: { title: "PF2E Creature Forge", authors: "", license: "ORC", remaster: true },
      rules: [],
      slug: null,
      traits: { value: [...new Set(definition?.traits ?? [])], rarity: definition?.rarity ?? "common" }
    },
    flags: {
      "pf2e-creature-forge": {
        afflictionRef: resource?.id,
        contentId: resource?.contentId ?? resource?.id,
        powerCost: Number(resource?.powerCost ?? 0),
        source: deepClone(resource?.source ?? {})
      }
    }
  };
}


function spellcastingLabel(entry) {
  const tradition = localizeKey(`PF2E_CREATURE_FORGE.SpellTradition.${entry.tradition}`, entry.tradition);
  const style = localizeKey(`PF2E_CREATURE_FORGE.SpellStyle.${entry.style}`, entry.style);
  return `${tradition} · ${style}`;
}

function compileSpellcastingEntry(entry) {
  return {
    name: spellcastingLabel(entry),
    type: "spellcastingEntry",
    img: "systems/pf2e/icons/default-icons/spellcastingEntry.svg",
    system: {
      autoHeightenLevel: { value: null },
      description: { value: "" },
      prepared: { value: entry.style, flexible: false },
      // NPC spellcasting statistics are supplied explicitly via spelldc. A base
      // proficiency rank of 1 matches current PF2E NPC spellcasting entries and
      // prevents the entry from being interpreted as an untrained character entry.
      proficiency: { value: 1 },
      publication: { title: "PF2E Creature Forge", authors: "", license: "ORC", remaster: true },
      rules: [],
      showSlotlessLevels: { value: false },
      slots: {},
      slug: null,
      spelldc: { dc: Number(entry.dc), value: Number(entry.attack) },
      tradition: { value: entry.tradition },
      traits: {}
    },
    flags: {
      "pf2e-creature-forge": {
        spellcastingId: entry.id,
        tradition: entry.tradition,
        style: entry.style,
        dcRank: entry.dcRank,
        powerCost: Number(entry.powerCost ?? 0)
      }
    }
  };
}

function compileSkills(skills = {}) {
  return Object.fromEntries(Object.entries(skills).map(([slug, skill]) => [slug, {
    base: Number(skill?.value ?? 0),
    special: (skill?.special ?? []).map((entry) => ({ ...entry }))
  }]));
}

function compileSenses(senses = []) {
  return senses.map((sense) => {
    const source = { type: String(sense.type), acuity: String(sense.acuity ?? "precise") };
    if (Number.isFinite(Number(sense.range)) && Number(sense.range) > 0) source.range = Number(sense.range);
    return source;
  });
}


function compileImmunities(entries = []) {
  return entries.map((entry) => {
    const source = { type: String(entry.type) };
    if (entry.exceptions?.length) source.exceptions = deepClone(entry.exceptions);
    return source;
  });
}

function compileWeaknesses(entries = []) {
  return entries.map((entry) => {
    const source = { type: String(entry.type), value: Number(entry.value) };
    if (entry.exceptions?.length) source.exceptions = deepClone(entry.exceptions);
    if (entry.applyOnce !== undefined) source.applyOnce = Boolean(entry.applyOnce);
    return source;
  });
}

function compileResistances(entries = []) {
  return entries.map((entry) => {
    const source = { type: String(entry.type), value: Number(entry.value) };
    if (entry.exceptions?.length) source.exceptions = deepClone(entry.exceptions);
    if (entry.doubleVs?.length) source.doubleVs = deepClone(entry.doubleVs);
    return source;
  });
}

function compileOtherSpeeds(speed = {}) {
  return (speed.other ?? [])
    .filter((entry) => Number(entry?.value) > 0)
    .map((entry) => ({ type: String(entry.type), value: Number(entry.value) }));
}

function compileMythicItem(entry) {
  const type = entry?.type === "reaction" ? "reaction" : entry?.type === "free" ? "free" : entry?.type === "action" ? "action" : "passive";
  const baseDescription = localizeKey(entry?.descriptionKey, entry?.description ?? "");
  let name = localizeKey(entry?.nameKey, entry?.name ?? "Mythic Ability");
  let detail = "";
  if (entry?.id === "mythic-resistance" && Number(entry?.parameters?.value) > 0) {
    name += ` ${Number(entry.parameters.value)}`;
    detail = ` <strong>${Number(entry.parameters.value)}</strong>`;
  }
  if (entry?.id === "mythic-resilience" && entry?.parameters?.saves?.length) {
    const saves = entry.parameters.saves.map((save) => localizeKey(`PF2E_CREATURE_FORGE.Mythic.Save.${save}`, save)).join(", ");
    name += ` (${saves})`;
    detail = ` <strong>${saves}</strong>`;
  }
  if (entry?.id === "mythic-skill" && entry?.parameters?.skills?.length) {
    const skills = entry.parameters.skills.map((skill) => localizeKey(`PF2E_CREATURE_FORGE.Skill.${skill}`, skill)).join(" / ");
    name += ` (${skills})`;
    detail = ` <strong>${skills}</strong>`;
  }
  if (entry?.id === "mythic-immunity" && entry?.parameters?.immunity) {
    const immunity = localizeKey(`PF2E_CREATURE_FORGE.Mythic.Immunity.${entry.parameters.immunity}`, entry.parameters.immunity);
    name += ` (${immunity})`;
    detail = ` <strong>${immunity}</strong>`;
  }
  return {
    name,
    type: "action",
    img: "icons/magic/symbols/runes-carved-stone-purple.webp",
    system: {
      actionType: { value: type },
      actions: { value: type === "action" ? Number(entry?.actionCost ?? 1) : null },
      category: "interaction",
      description: { value: `<p>${baseDescription}${detail}</p>` },
      publication: { title: "Pathfinder War of Immortals", authors: "", license: "ORC", remaster: true },
      rules: [],
      slug: null,
      traits: { value: [...new Set(["mythic", ...(entry?.traits ?? [])])], rarity: "common" }
    },
    flags: { "pf2e-creature-forge": { mythicAbilityId: entry?.id, mythicPointCost: Number(entry?.pointCost ?? 0), mythicParameters: deepClone(entry?.parameters ?? {}) } }
  };
}

export function compileActorSource(blueprint, options = {}) {
  const validation = validateBlueprint(blueprint);
  if (!validation.valid) {
    const error = new Error(`Invalid CreatureBlueprint: ${validation.errors.map((entry) => entry.message).join(" ")}`);
    error.validation = validation;
    throw error;
  }

  const name = String(options.name ?? blueprint.identity.name ?? "Creature").trim() || "Creature";
  const hp = Number(blueprint.statistics.hp.value);
  const abilities = Object.fromEntries(
    ["str", "dex", "con", "int", "wis", "cha"].map((ability) => [ability, { mod: Number(blueprint.statistics.abilities?.[ability]?.value ?? 0) }])
  );
  const attackItems = (blueprint.combat?.attacks ?? []).map(compileMeleeItem);
  const effectResources = new Map((blueprint.resources?.effects ?? []).map((resource) => [resource.id, resource]));
  const abilityItems = (blueprint.abilities ?? []).map((ability) => compileAbilityItem(ability, effectResources));
  const afflictionItems = (blueprint.resources?.afflictions ?? []).map(compileAfflictionItem);
  const spellcastingItems = (blueprint.combat?.spellcasting ?? []).map(compileSpellcastingEntry);
  const mythicItems = (blueprint.mythic?.actions ?? []).map(compileMythicItem);
  const skills = compileSkills(blueprint.statistics?.skills ?? {});
  const senses = compileSenses(blueprint.statistics?.senses ?? []);
  const otherSpeeds = compileOtherSpeeds(blueprint.statistics?.speed ?? {});

  const artwork = artSource(options.artwork);
  const source = {
    name,
    type: "npc",
    ...artwork,
    img: options.img ?? artwork.img ?? "icons/creatures/abilities/dragon-breath-purple.webp",
    system: {
      traits: {
        value: [...new Set(blueprint.identity.traits ?? [])],
        rarity: "common",
        size: { value: blueprint.identity.size ?? "med" }
      },
      abilities,
      attributes: {
        ac: { value: Number(blueprint.statistics.ac.value), details: "" },
        adjustment: null,
        hp: { value: hp, max: hp, temp: 0, details: "" },
        immunities: compileImmunities(blueprint.defenses?.immunities ?? []),
        weaknesses: compileWeaknesses(blueprint.defenses?.weaknesses ?? []),
        resistances: compileResistances(blueprint.defenses?.resistances ?? []),
        speed: { value: Number(blueprint.statistics.speed?.land ?? 25), otherSpeeds, details: "" },
        allSaves: { value: "" }
      },
      skills,
      perception: {
        mod: Number(blueprint.statistics.perception.value),
        details: "",
        senses,
        vision: true
      },
      initiative: { statistic: "perception" },
      details: {
        level: { value: Number(blueprint.identity.level) },
        alliance: "opposition",
        languages: { value: [], details: "" },
        blurb: "",
        publicNotes: "",
        privateNotes: "",
        publication: { title: "PF2E Creature Forge", authors: "", license: "ORC", remaster: true }
      },
      saves: {
        fortitude: { value: Number(blueprint.statistics.saves.fortitude.value), saveDetail: "" },
        reflex: { value: Number(blueprint.statistics.saves.reflex.value), saveDetail: "" },
        will: { value: Number(blueprint.statistics.saves.will.value), saveDetail: "" }
      },
      resources: { focus: { value: 0, max: 0 }, ...(blueprint.mythic?.enabled ? { mythicPoints: { value: Number(blueprint.mythic?.points?.value ?? 3), max: 3 } } : {}) }
    },
    items: [...attackItems, ...abilityItems, ...afflictionItems, ...spellcastingItems, ...mythicItems],
    flags: {
      "pf2e-creature-forge": {
        blueprintSchemaVersion: blueprint.schemaVersion,
        generatorVersion: blueprint.metadata?.generatorVersion ?? MODULE_VERSION,
        seed: blueprint.metadata?.seed ?? "",
        blueprint: normalizeBlueprintLocks(deepClone(blueprint))
      }
    }
  };

  return {
    actorSource: source,
    integrationPlan: {
      attacks: deepClone(blueprint.combat?.attacks ?? []),
      spellcasting: deepClone(blueprint.combat?.spellcasting ?? []),
      abilities: deepClone(blueprint.abilities ?? []),
      effects: deepClone(blueprint.resources?.effects ?? []),
      auras: deepClone(blueprint.resources?.auras ?? []),
      afflictions: deepClone(blueprint.resources?.afflictions ?? []),
      mythic: deepClone(blueprint.mythic ?? { enabled: false }),
      loot: deepClone(blueprint.loot ?? { policy: "auto" })
    },
    validation
  };
}

export async function createActorFromBlueprint(blueprint, options = {}) {
  if (!globalThis.Actor?.create) throw new Error("Foundry Actor API is unavailable.");
  const compiled = compileActorSource(blueprint, options);
  const actor = await globalThis.Actor.create(compiled.actorSource, { renderSheet: false });
  let runtime = null;
  if (typeof options.postCreate === "function") runtime = await options.postCreate(actor, blueprint, compiled);
  if (options.renderSheet ?? true) actor?.sheet?.render?.(true);
  return { actor, compiled, runtime };
}
