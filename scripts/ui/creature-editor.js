import { ArtworkPicker } from "./artwork.js";
import { RANKS, SIZES, SKILL_SLUGS } from "../constants.js";
import { ROLE_IDS } from "../core/role-presets.js";
import { deepClone } from "../core/clone.js";
import { adjustPreviewNumber, canRerollSection, sectionLocked, toggleSectionLock } from "../core/blueprint-controls.js";
import { CreatureEditorSession } from "./editor-session.js";
import { ABILITY_FOCUS_GROUPS, additionalAbilityFocus, normalizeAbilityFocus } from "../core/ability-focus-tags.js";
import { resolveAttackNameKey } from "../core/attack-localization.js";
import { localize } from "../i18n.js";
import { abilityMechanicsLabel } from "../ability-presentation.js";
import { localizeAuraResourceDefinition, localizeAfflictionResourceDefinition } from "../special-feature-localization.js";

const ABILITIES = Object.freeze(["str", "dex", "con", "int", "wis", "cha"]);

function option(value, label, selected) {
  return `<option value="${value}"${String(selected) === String(value) ? " selected" : ""}>${label}</option>`;
}

function rankOptions(current, allowed, includeRole = true) {
  const result = [];
  if (includeRole) result.push(option("role", localize("PF2E_CREATURE_FORGE.Editor.RoleDefault", "Role default"), current));
  for (const rank of allowed) result.push(option(rank, localize(`PF2E_CREATURE_FORGE.Rank.${rank}`, rank), current));
  return result.join("");
}

function roleOptions(current) {
  return ROLE_IDS.map((role) => option(role, localize(`PF2E_CREATURE_FORGE.Role.${role}`, role), current)).join("");
}

function mythicRoleOptions(current) {
  return ["auto", "ambusher", "brute", "caster", "striker"]
    .map((role) => option(role, localize(`PF2E_CREATURE_FORGE.Mythic.Role.${role}`, role), current))
    .join("");
}

function sizeOptions(current) {
  return SIZES.map((size) => option(size, localize(`PF2E_CREATURE_FORGE.Size.${size}`, size), current)).join("");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
}

function number(value) {
  return Number.isFinite(Number(value)) ? Number(value) : 0;
}

function signed(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return n >= 0 ? `+${n}` : String(n);
}

function rankLabel(rank) {
  return localize(`PF2E_CREATURE_FORGE.Rank.${rank}`, rank ?? "");
}

function attackNameLabel(attack) {
  const nameKey = resolveAttackNameKey(attack);
  return nameKey ? localize(nameKey, attack?.name ?? "") : String(attack?.name ?? "");
}

function damageTypeLabel(type) {
  return localize(`PF2E_CREATURE_FORGE.DamageType.${type}`, type ?? "");
}

function skillLabel(slug) {
  return localize(`PF2E_CREATURE_FORGE.Skill.${slug}`, slug ?? "");
}

function movementLabel(type) {
  return localize(`PF2E_CREATURE_FORGE.Movement.${type}`, type ?? "");
}

function senseLabel(type) {
  return localize(`PF2E_CREATURE_FORGE.Sense.${type}`, type ?? "");
}

function abilityNameLabel(ability) {
  return localize(ability?.nameKey, ability?.name ?? ability?.contentId ?? "Ability");
}

function abilityDescriptionLabel(ability) {
  return localize(ability?.descriptionKey, ability?.description ?? "");
}

function abilityTypeLabel(ability) {
  const type = ability?.type ?? "action";
  if (type === "action") return `${Number(ability?.actionCost ?? 1)} ${localize("PF2E_CREATURE_FORGE.AbilityType.Actions", "actions")}`;
  return localize(`PF2E_CREATURE_FORGE.AbilityType.${type}`, type);
}

function traitLabel(trait) {
  const own = localize(`PF2E_CREATURE_FORGE.Trait.${trait}`, "");
  if (own) return own;
  return String(trait ?? "").replaceAll("-", " ");
}

function spellTraditionLabel(tradition) {
  return localize(`PF2E_CREATURE_FORGE.SpellTradition.${tradition}`, String(tradition ?? ""));
}

function spellStyleLabel(style) {
  return localize(`PF2E_CREATURE_FORGE.SpellStyle.${style}`, String(style ?? ""));
}

function spellBreadthLabel(breadth) {
  return localize(`PF2E_CREATURE_FORGE.SpellBreadth.${breadth}`, String(breadth ?? ""));
}

function spellRankLabel(spell) {
  if (spell?.cantrip) return localize("PF2E_CREATURE_FORGE.Spell.Cantrip", "Cantrip");
  return `${localize("PF2E_CREATURE_FORGE.Spell.Rank", "Rank")} ${Number(spell?.rank ?? spell?.baseRank ?? 1)}`;
}

function effectTimingLabel(timing) {
  const keys = {
    "after-use": "PF2E_CREATURE_FORGE.Runtime.Timing.AfterUse",
    "trigger": "PF2E_CREATURE_FORGE.Runtime.Timing.Trigger",
    "failed-save": "PF2E_CREATURE_FORGE.Runtime.Timing.FailedSave",
    "critical-failure": "PF2E_CREATURE_FORGE.Runtime.Timing.CriticalFailure",
    "on-hit": "PF2E_CREATURE_FORGE.Runtime.Timing.OnHit",
    "on-success": "PF2E_CREATURE_FORGE.Runtime.Timing.OnSuccess",
    "always": "PF2E_CREATURE_FORGE.Runtime.Timing.Always",
    "rebirth": "PF2E_CREATURE_FORGE.Runtime.Timing.Rebirth"
  };
  const key = keys[String(timing ?? "")];
  return key ? localize(key, timing) : String(timing ?? "");
}

function contentSourceLabel(source) {
  const moduleId = source?.moduleId ?? "";
  if (!moduleId) return "";
  if (moduleId === "pf2e-creature-forge") return localize("PF2E_CREATURE_FORGE.Source.Core", "Creature Forge Core");
  return globalThis.game?.modules?.get?.(moduleId)?.title ?? moduleId;
}

function affinityTypeLabel(type) {
  return localize(`PF2E_CREATURE_FORGE.AffinityType.${type}`, String(type ?? "").replaceAll("-", " "));
}

function affinitySourceLabel(entry) {
  const key = entry?.source?.labelKey;
  if (key) return localize(key, entry?.source?.contentId ?? "");
  if (entry?.source?.kind === "manual") return localize("PF2E_CREATURE_FORGE.AffinitySource.Manual", "Manual");
  return entry?.source?.moduleId ?? entry?.source?.kind ?? "";
}

function affinityRows(entries = [], { valued = false } = {}) {
  return entries.map((entry) => {
    const exceptions = entry.exceptions?.length
      ? ` · ${localize("PF2E_CREATURE_FORGE.Affinity.Except", "except")} ${entry.exceptions.map(affinityTypeLabel).join(", ")}`
      : "";
    const doubled = entry.doubleVs?.length
      ? ` · ${localize("PF2E_CREATURE_FORGE.Affinity.DoubleVs", "double vs.")} ${entry.doubleVs.map(affinityTypeLabel).join(", ")}`
      : "";
    const source = affinitySourceLabel(entry);
    return `<li class="cf-compact-row"><strong>${escapeHtml(affinityTypeLabel(entry.type))}${valued ? ` ${Number(entry.value ?? 0)}` : ""}</strong><span>${escapeHtml(`${exceptions}${doubled}`.replace(/^ · /, ""))}${source ? `<small>${escapeHtml(source)}</small>` : ""}</span></li>`;
  }).join("");
}

function speedOptions(current, { land = false } = {}) {
  const result = [];
  if (land) result.push(option("role", localize("PF2E_CREATURE_FORGE.Editor.RoleDefault", "Role default"), current));
  else {
    result.push(option("auto", localize("PF2E_CREATURE_FORGE.Field.Auto", "Automatic"), current));
    result.push(option("none", localize("PF2E_CREATURE_FORGE.Field.None", "None"), current));
  }
  for (const value of [10, 15, 20, 25, 30, 35, 40, 50, 60]) result.push(option(String(value), `${value} ft.`, current));
  return result.join("");
}

function triStateOptions(current) {
  return [
    option("auto", localize("PF2E_CREATURE_FORGE.Field.Auto", "Automatic"), current),
    option("on", localize("PF2E_CREATURE_FORGE.Field.Enabled", "Enabled"), current),
    option("off", localize("PF2E_CREATURE_FORGE.Field.Disabled", "Disabled"), current)
  ].join("");
}

export class EmbeddedCreatureEditor {
  static CONTRACT_VERSION = 14;

  constructor({ api, session = null, request = {}, blueprint = null, mode = "create", layout = "full", activeTab = "creature", capabilities = {}, onChange = null, onGenerate = null } = {}) {
    if (!api) throw new Error("EmbeddedCreatureEditor requires the Creature Forge API.");
    this.api = api;
    this.session = session ?? new CreatureEditorSession({ api, request, blueprint, mode });
    this.mode = mode;
    this.layout = layout;
    this.activeTab = activeTab === "sources" ? "sources" : "creature";
    this.tabScrollPositions = { creature: 0, sources: 0 };
    this.panelScrollPositions = { concept: 0, generated: 0, sources: 0 };
    this.sourceListScrollPositions = {};
    this.capabilities = {
      generation: true,
      actorCreation: false,
      sourceSelection: false,
      persistSourceSelection: false,
      advancedEditing: true,
      effectEditing: true,
      auraEditing: true,
      afflictionEditing: true,
      ...capabilities
    };
    this.onChange = onChange;
    this.onGenerate = onGenerate;
    this.container = null;
    this.artwork = new ArtworkPicker();
    this.root = null;
    this.scrollElement = null;
    this.boundHandler = null;
    this.effectEditor = null;
    this.auraEditor = null;
    this.afflictionEditor = null;
    this.activeEffectId = null;
    this.activeAuraId = null;
    this.activeAfflictionId = null;
  }

  get value() { return deepClone(this.session.blueprint); }
  get request() { return deepClone(this.session.request); }
  get isDirty() { return Boolean(this.session.dirty); }
  get element() { return this.root; }
  get currentTab() { return this.activeTab; }

  setActiveTab(tab) {
    const next = tab === "sources" && this.capabilities.sourceSelection ? "sources" : "creature";
    if (next === this.activeTab) return this;
    if (this.scrollElement) this.tabScrollPositions[this.activeTab] = this.scrollElement.scrollTop;
    if (this.activeTab === "creature" && this.root) {
      this.panelScrollPositions.concept = this.root.querySelector("[data-cf-concept-scroll]")?.scrollTop ?? this.panelScrollPositions.concept;
      this.panelScrollPositions.generated = this.root.querySelector("[data-cf-generated-scroll]")?.scrollTop ?? this.panelScrollPositions.generated;
    } else if (this.activeTab === "sources" && this.root) {
      this.panelScrollPositions.sources = this.root.querySelector(".cf-sources-panel")?.scrollTop ?? this.panelScrollPositions.sources;
      for (const list of this.root.querySelectorAll("[data-cf-source-list]")) this.sourceListScrollPositions[list.dataset.cfSourceList] = list.scrollTop;
    }
    this.activeEffectId = null;
    this.activeAuraId = null;
    this.activeAfflictionId = null;
    this.activeTab = next;
    this.#render({ captureScroll: false });
    return this;
  }

  async mount(container, options = {}) {
    if (!(container instanceof HTMLElement)) throw new TypeError("Creature editor host must be an HTMLElement.");
    this.unmount();
    this.container = container;
    this.container.classList.add("cf-editor-mount");
    if (options.layout) this.layout = options.layout;
    if (options.activeTab) this.activeTab = options.activeTab === "sources" && this.capabilities.sourceSelection ? "sources" : "creature";
    if (!this.capabilities.sourceSelection) this.activeTab = "creature";
    if (Number.isFinite(Number(options.minHeight))) {
      this.container.style.setProperty("--cf-editor-min-height", `${Math.max(320, Number(options.minHeight))}px`);
    }
    try {
      await this.api.sources.ensure(this.session.request.sources);
      this.#reconcileContentSelection();
    } catch (error) {
      console.warn("pf2e-creature-forge | Could not prepare compendium discovery sources.", error);
      globalThis.ui?.notifications?.warn?.(localize("PF2E_CREATURE_FORGE.Notifications.SourceScanFailed", "One or more creature compendiums could not be scanned."));
    }
    if (!this.session.blueprint) {
      try { await this.session.generateAsync(); } catch (error) {
        console.warn("pf2e-creature-forge | Async initial generation failed; using synchronous blueprint plan.", error);
        this.session.generate();
      }
    }
    this.#render();
    return this;
  }

  unmount({ clearContainer = true } = {}) {
    this.effectEditor?.unmount?.();
    this.auraEditor?.unmount?.();
    this.afflictionEditor?.unmount?.();
    this.effectEditor = null;
    this.auraEditor = null;
    this.afflictionEditor = null;
    if (this.root && this.boundHandler) {
      this.root.removeEventListener("change", this.boundHandler);
      this.root.removeEventListener("input", this.boundHandler);
      this.root.removeEventListener("click", this.boundHandler);
    }
    if (this.container) {
      this.container.classList.remove("cf-editor-mount");
      this.container.style.removeProperty("--cf-editor-min-height");
      if (clearContainer) this.container.replaceChildren();
    }
    this.root = null;
    this.scrollElement = null;
    this.boundHandler = null;
    this.container = null;
  }

  destroy() { this.unmount(); }

  async setValue(blueprint) {
    this.artwork.reset();
    this.session.blueprint = deepClone(blueprint);
    this.session.request = this.api.createRequest(blueprint?.metadata?.requestSnapshot ?? this.session.request);
    this.session.dirty = true;
    await this.api.sources.ensure(this.session.request.sources);
    this.#reconcileContentSelection();
    this.#render();
    return this;
  }

  async setRequest(request) {
    this.session.setRequest(request);
    await this.api.sources.ensure(this.session.request.sources);
    this.#reconcileContentSelection();
    this.#render();
    return this;
  }

  async refreshSources({ force = false } = {}) {
    await this.api.sources.ensure(this.session.request.sources, { force });
    this.#reconcileContentSelection();
    this.#render();
    return this;
  }

  validate() { return this.session.validate(); }
  markClean() { this.session.markClean(); }

  async #emitChange(kind = "change") {
    await this.onChange?.({ kind, blueprint: this.value, request: this.request, validation: this.validate(), dirty: this.isDirty });
  }

  #syncRequestFromForm() {
    if (!this.container) return;
    const root = this.root ?? this.container;
    const request = this.api.createRequest(this.session.request);
    const get = (name) => root.querySelector(`[name="${name}"]`);
    request.identity.name = get("name")?.value ?? "";
    request.identity.level = number(get("level")?.value);
    request.identity.role = get("role")?.value ?? "custom";
    request.identity.category = get("category")?.value ?? "humanoid";
    request.mythic.enabled = Boolean(get("mythicEnabled")?.checked);
    request.mythic.role = get("mythicRole")?.value ?? "auto";
    request.identity.subtypes = [...(get("subtypes")?.selectedOptions ?? [])].map((entry) => entry.value).filter(Boolean);
    for (const [field, key] of Object.entries({
      categorySources: "categories", subtypeSources: "subtypes", abilitySources: "abilities",
      auraSources: "auras", afflictionSources: "afflictions", spellSources: "spells", lootSources: "loot"
    })) {
      if (root.querySelector(`[data-cf-source-group="${field}"]`)) {
        request.sources[key] = [...root.querySelectorAll(`input[name="${field}"]:checked`)].map((entry) => entry.value);
      }
    }
    request.identity.size = get("size")?.value ?? "med";
    for (const ability of ABILITIES) request.attributes[ability] = get(ability)?.value ?? "role";
    request.defenses.ac = get("ac")?.value ?? "role";
    request.defenses.hp = get("hp")?.value ?? "role";
    request.defenses.perception = get("perception")?.value ?? "role";
    request.defenses.saves.fortitude = get("fortitude")?.value ?? "role";
    request.defenses.saves.reflex = get("reflex")?.value ?? "role";
    request.defenses.saves.will = get("will")?.value ?? "role";
    request.defensiveAffinities.mode = get("affinityMode")?.value ?? "auto";
    request.defensiveAffinities.hpCompensation = get("affinityHpCompensation")?.value ?? "auto";
    request.offense.attack = get("attackRank")?.value ?? "role";
    request.offense.damage = get("damageRank")?.value ?? "role";
    request.offense.kind = get("attackKind")?.value ?? "role";
    request.offense.damageType = get("damageType")?.value ?? "auto";
    request.options.attackCount = number(get("attackCount")?.value ?? 1);
    const skillCount = get("skillCount")?.value ?? "role";
    request.skills.count = skillCount === "role" ? "role" : number(skillCount);
    request.skills.primaryRank = get("primarySkillRank")?.value ?? "role";
    request.skills.preferred = String(get("preferredSkills")?.value ?? "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
    const landSpeed = get("landSpeed")?.value ?? "role";
    request.movement.land = landSpeed === "role" ? "role" : number(landSpeed);
    for (const type of ["climb", "swim", "fly", "burrow"]) {
      const value = get(`${type}Speed`)?.value ?? "auto";
      request.movement[type] = ["auto", "none"].includes(value) ? value : number(value);
    }
    request.senses.lowLightVision = get("lowLightVision")?.value ?? "auto";
    request.senses.darkvision = get("darkvision")?.value ?? "auto";
    request.senses.scent = get("scent")?.value ?? "auto";
    request.senses.scentRange = number(get("scentRange")?.value ?? 30);
    request.abilities.mode = get("abilityMode")?.value ?? "auto";
    const abilityCount = get("abilityCount")?.value ?? "role";
    request.abilities.count = abilityCount === "role" ? "role" : number(abilityCount);
    request.abilities.complexity = get("abilityComplexity")?.value ?? "standard";
    const abilityPowerBudget = get("abilityPowerBudget")?.value ?? "auto";
    request.abilities.powerBudget = abilityPowerBudget === "auto" ? "auto" : number(abilityPowerBudget);
    request.abilities.focus = normalizeAbilityFocus([
      ...[...root.querySelectorAll('input[name="abilityFocusChoice"]:checked')].map((input) => input.value),
      ...String(get("abilityFocus")?.value ?? "").split(",")
    ]);
    request.specialFeatures.frequency = get("specialFrequency")?.value ?? "normal";
    request.specialFeatures.auras.mode = get("auraMode")?.value ?? "auto";
    request.specialFeatures.afflictions.mode = get("afflictionMode")?.value ?? "auto";
    request.spellcasting.mode = get("spellcastingMode")?.value ?? "auto";
    request.spellcasting.style = get("spellcastingStyle")?.value ?? "auto";
    request.spellcasting.tradition = get("spellTradition")?.value ?? "auto";
    request.spellcasting.dcRank = get("spellDcRank")?.value ?? "role";
    const highestSpellRank = get("spellHighestRank")?.value ?? "auto";
    request.spellcasting.highestRank = highestSpellRank === "auto" ? "auto" : number(highestSpellRank);
    request.spellcasting.breadth = get("spellBreadth")?.value ?? "standard";
    request.spellcasting.themes = String(get("spellThemes")?.value ?? "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
    request.loot.mode = get("lootMode")?.value ?? "auto";
    request.loot.equipment.mode = get("lootEquipmentMode")?.value ?? "auto";
    request.loot.salvage.mode = get("lootSalvageMode")?.value ?? "auto";
    request.loot.hoard.mode = get("lootHoardMode")?.value ?? "auto";
    request.loot.signature.mode = get("lootSignatureMode")?.value ?? "auto";
    request.loot.treasureProfile = get("lootTreasureProfile")?.value ?? "standard";
    request.loot.hoardProfile = get("lootHoardProfile")?.value ?? "hoard";
    request.loot.environment = get("lootEnvironment")?.value ?? "generic";
    request.loot.useItemForge = get("lootUseItemForge") ? Boolean(get("lootUseItemForge")?.checked) : true;
    request.generation.seed = get("seed")?.value ?? "";
    request.generation.variation = get("variation")?.value ?? "balanced";
    this.session.setRequest(request);
  }

  #reconcileContentSelection() {
    const request = this.api.createRequest(this.session.request);
    const categories = this.api.sources.listContent("category", { selectedSources: request.sources.categories });
    const categorySlugs = new Set(categories.map((entry) => entry.slug ?? entry.id));
    if (!categorySlugs.has(request.identity.category)) {
      request.identity.category = categorySlugs.has("humanoid") ? "humanoid" : (categories[0]?.slug ?? categories[0]?.id ?? "humanoid");
    }
    const subtypeSlugs = new Set(this.api.sources.listContent("subtype", { selectedSources: request.sources.subtypes }).map((entry) => entry.slug ?? entry.id));
    request.identity.subtypes = (request.identity.subtypes ?? []).filter((slug) => subtypeSlugs.has(slug));
    this.session.setRequest(request);
  }

  async #applySourceSelection(kind = "source-selection-change") {
    const previousSources = deepClone(this.session.request.sources);
    this.#syncRequestFromForm();
    this.session.request.sources.explicitSelection = true;
    try {
      await this.api.sources.ensure(this.session.request.sources);
      this.#reconcileContentSelection();
      if (this.capabilities.persistSourceSelection) await this.api.sources.setDefaults(this.session.request.sources);
      this.#render();
      await this.#emitChange(kind);
    } catch (error) {
      // Failed compendium scans must not leave behind an unsaved/invalid selection.
      this.session.request.sources = previousSources;
      this.#render();
      console.error("pf2e-creature-forge | Source selection failed.", error);
      globalThis.ui?.notifications?.error?.(localize("PF2E_CREATURE_FORGE.Notifications.SourceScanFailed", "One or more creature compendiums could not be scanned."));
    }
  }

  async #handleEvent(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const requestedTab = target.closest?.("[data-cf-tab]")?.dataset?.cfTab;
    if (event.type === "click" && requestedTab) {
      event.preventDefault();
      this.setActiveTab(requestedTab);
      return;
    }

    const action = target.closest?.("[data-cf-action]")?.dataset?.cfAction;
    if (event.type === "click" && action) {
      event.preventDefault();
      if (action === "generate") {
        this.#syncRequestFromForm();
        await this.session.generateAsync();
        this.artwork.reset();
        this.#render();
        await this.onGenerate?.({ blueprint: this.value, request: this.request });
        await this.#emitChange("generate");
      } else if (action === "reroll-all") {
        this.#syncRequestFromForm();
        await this.session.rerollAsync({ scope: "all", request: this.session.request });
        this.artwork.reset();
        this.#render();
        await this.onGenerate?.({ blueprint: this.value, request: this.request });
        await this.#emitChange("reroll-all");
      } else if (action === "toggle-section-lock") {
        const scope = target.closest?.("[data-cf-section]")?.dataset.cfSection;
        if (this.mode !== "view" && this.session.blueprint && scope) {
          const previousSpellLock = scope === "spellcasting" && Boolean(this.session.blueprint.combat?.spellcasting?.[0]?.locked);
          if (previousSpellLock) {
            this.session.blueprint.locks ??= {};
            this.session.blueprint.locks.spellcasting = false;
            this.session.blueprint.combat.spellcasting[0].locked = false;
          } else if (!toggleSectionLock(this.session.blueprint, scope)) return;
          this.session.dirty = true;
          this.#render();
          await this.#emitChange("section-lock");
        }
      } else if (action === "reroll-section") {
        const scope = target.closest?.("[data-cf-section]")?.dataset.cfSection;
        if (this.capabilities.generation && canRerollSection(this.session.blueprint, scope)) {
          if (scope === "loot") {
            this.session.blueprint = await this.api.loot.refresh(this.session.blueprint, this.session.request);
            this.session.request = deepClone(this.session.blueprint.metadata.requestSnapshot);
            this.session.dirty = true;
          } else {
            this.session.reroll({ scope });
          }
          this.#render();
          await this.#emitChange("reroll-section");
        }
      } else if (action === "adjust-number") {
        const button = target.closest?.("[data-cf-stat-path]");
        if (this.mode !== "view" && this.session.blueprint && button && adjustPreviewNumber(this.session.blueprint, button.dataset.cfStatPath, Number(button.dataset.cfDelta))) {
          this.session.dirty = true;
          this.#render();
          await this.#emitChange("adjust-number");
        }
      } else if (action === "reroll-hp") {
        if (sectionLocked(this.session.blueprint, "defenses") || sectionLocked(this.session.blueprint, "statistics.hp")) return;
        this.session.reroll({ scope: "statistics.hp" });
        this.#render();
        await this.#emitChange("reroll-hp");
      } else if (action === "reroll-loot") {
        if (this.session.blueprint && !sectionLocked(this.session.blueprint, "loot")) {
          this.session.blueprint = await this.api.loot.refresh(this.session.blueprint, this.session.request);
          this.session.request = deepClone(this.session.blueprint.metadata.requestSnapshot);
          this.session.dirty = true;
          this.#render();
          await this.#emitChange("reroll-loot");
        }
      } else if (action === "reroll-loot-channel") {
        const channel = target.closest?.("[data-loot-channel]")?.dataset?.lootChannel;
        if (channel && !sectionLocked(this.session.blueprint, "loot") && this.session.blueprint?.loot?.channels?.[channel] && !this.session.blueprint.loot.channels[channel].locked) {
          this.session.blueprint = await this.api.loot.refreshChannel(this.session.blueprint, channel, this.session.request);
          this.session.request = deepClone(this.session.blueprint.metadata.requestSnapshot);
          this.session.dirty = true;
          this.#render();
          await this.#emitChange("reroll-loot-channel");
        }
      } else if (action === "toggle-loot-lock") {
        const channel = target.closest?.("[data-loot-channel]")?.dataset?.lootChannel;
        const entry = channel ? this.session.blueprint?.loot?.channels?.[channel] : null;
        if (entry) {
          entry.locked = !entry.locked;
          this.session.dirty = true;
          this.#render();
          await this.#emitChange("loot-lock");
        }
      } else if (action === "reroll-skills") {
        if (sectionLocked(this.session.blueprint, "statistics.skills")) return;
        this.session.reroll({ scope: "statistics.skills" });
        this.#render();
        await this.#emitChange("reroll-skills");
      } else if (action === "reroll-movement") {
        if (sectionLocked(this.session.blueprint, "statistics.movement")) return;
        this.session.reroll({ scope: "statistics.movement" });
        this.#render();
        await this.#emitChange("reroll-movement");
      } else if (action === "reroll-senses") {
        if (sectionLocked(this.session.blueprint, "statistics.senses")) return;
        this.session.reroll({ scope: "statistics.senses" });
        this.#render();
        await this.#emitChange("reroll-senses");
      } else if (action === "reroll-attacks") {
        if (sectionLocked(this.session.blueprint, "combat.attacks")) return;
        this.session.reroll({ scope: "combat.attacks" });
        this.#render();
        await this.#emitChange("reroll-attacks");
      } else if (action === "reroll-affinities") {
        if (!canRerollSection(this.session.blueprint, "defenses.affinities")) return;
        this.session.reroll({ scope: "defenses.affinities" });
        this.#render();
        await this.#emitChange("reroll-affinities");
      } else if (action === "reroll-abilities") {
        if (sectionLocked(this.session.blueprint, "abilities")) return;
        this.session.reroll({ scope: "abilities" });
        this.activeEffectId = null;
        this.#render();
        await this.#emitChange("reroll-abilities");
      } else if (action === "reroll-auras") {
        if (sectionLocked(this.session.blueprint, "auras")) return;
        this.session.reroll({ scope: "auras" });
        this.activeAuraId = null;
        this.#render();
        await this.#emitChange("reroll-auras");
      } else if (action === "reroll-afflictions") {
        if (sectionLocked(this.session.blueprint, "afflictions")) return;
        this.session.reroll({ scope: "afflictions" });
        this.activeAfflictionId = null;
        this.#render();
        await this.#emitChange("reroll-afflictions");
      } else if (action === "reroll-spellcasting") {
        if (sectionLocked(this.session.blueprint, "spellcasting")) return;
        this.session.reroll({ scope: "spellcasting" });
        this.#render();
        await this.#emitChange("reroll-spellcasting");
      } else if (action === "reroll-spell") {
        const spellId = target.closest?.("[data-spell-id]")?.dataset?.spellId;
        if (spellId && !sectionLocked(this.session.blueprint, "spellcasting")) {
          this.session.reroll({ scope: `spell:${spellId}` });
          this.#render();
          await this.#emitChange("reroll-spell");
        }
      } else if (action === "toggle-spell-lock") {
        const spellId = target.closest?.("[data-spell-id]")?.dataset?.spellId;
        const spell = this.session.blueprint?.combat?.spellcasting?.[0]?.spells?.find((entry) => entry.id === spellId);
        if (spell) {
          spell.locked = !spell.locked;
          this.session.dirty = true;
          this.#render();
          await this.#emitChange("spell-lock");
        }
      } else if (action === "toggle-spellcasting-lock") {
        const entry = this.session.blueprint?.combat?.spellcasting?.[0];
        if (entry) {
          entry.locked = !entry.locked;
          this.session.dirty = true;
          this.#render();
          await this.#emitChange("spellcasting-lock");
        }
      } else if (action === "toggle-aura-lock") {
        const aura = this.session.blueprint?.resources?.auras?.[0];
        if (aura) {
          aura.locked = !aura.locked;
          this.session.dirty = true;
          this.#render();
          await this.#emitChange("aura-lock");
        }
      } else if (action === "toggle-affliction-lock") {
        const affliction = this.session.blueprint?.resources?.afflictions?.[0];
        if (affliction) {
          affliction.locked = !affliction.locked;
          this.session.dirty = true;
          this.#render();
          await this.#emitChange("affliction-lock");
        }
      } else if (action === "edit-aura" && this.capabilities.auraEditing) {
        const auraId = target.closest?.("[data-aura-id]")?.dataset?.auraId;
        if (auraId) {
          this.activeAuraId = auraId;
          this.activeAfflictionId = null;
          this.activeEffectId = null;
          this.#render();
        }
      } else if (action === "edit-affliction" && this.capabilities.afflictionEditing) {
        const afflictionId = target.closest?.("[data-affliction-id]")?.dataset?.afflictionId;
        if (afflictionId) {
          this.activeAfflictionId = afflictionId;
          this.activeAuraId = null;
          this.activeEffectId = null;
          this.#render();
        }
      } else if (action === "close-aura-editor") {
        this.activeAuraId = null;
        this.#render();
      } else if (action === "close-affliction-editor") {
        this.activeAfflictionId = null;
        this.#render();
      } else if (action === "reroll-ability") {
        const abilityId = target.closest?.("[data-ability-id]")?.dataset?.abilityId;
        if (abilityId && !sectionLocked(this.session.blueprint, "abilities")) {
          this.session.reroll({ scope: `ability:${abilityId}` });
          this.activeEffectId = null;
          this.#render();
          await this.#emitChange("reroll-ability");
        }
      } else if (action === "toggle-ability-lock") {
        const abilityId = target.closest?.("[data-ability-id]")?.dataset?.abilityId;
        const ability = this.session.blueprint?.abilities?.find((entry) => entry.id === abilityId);
        if (ability) {
          ability.locked = !ability.locked;
          this.session.dirty = true;
          this.#render();
          await this.#emitChange("ability-lock");
        }
      } else if (action === "edit-ability-effect" && this.capabilities.effectEditing) {
        const effectId = target.closest?.("[data-effect-id]")?.dataset?.effectId;
        if (effectId) {
          this.activeEffectId = effectId;
          this.#render();
        }
      } else if (action === "close-effect-editor") {
        this.activeEffectId = null;
        this.#render();
      } else if (["select-all-sources", "clear-sources"].includes(action) && this.capabilities.sourceSelection && this.mode !== "view") {
        const group = target.closest?.("[data-cf-source-group]");
        if (group) {
          for (const input of group.querySelectorAll('input[type="checkbox"]')) input.checked = action === "select-all-sources";
          await this.#applySourceSelection();
        }
      } else if (action === "refresh-sources" && this.capabilities.sourceSelection) {
        this.#syncRequestFromForm();
        try {
          await this.api.sources.ensure(this.session.request.sources, { force: true });
          this.#reconcileContentSelection();
          if (this.capabilities.persistSourceSelection) await this.api.sources.setDefaults(this.session.request.sources);
          this.#render();
          await this.#emitChange("sources-refreshed");
        } catch (error) {
          console.error("pf2e-creature-forge | Source refresh failed.", error);
          globalThis.ui?.notifications?.error?.(localize("PF2E_CREATURE_FORGE.Notifications.SourceScanFailed", "One or more creature compendiums could not be scanned."));
        }
      } else if (action === "create-actor" && this.capabilities.actorCreation) {
        const blueprint = this.session.blueprint;
        const artwork = globalThis.game?.user?.isGM ? await this.artwork.forCreation(blueprint.identity) : null;
        if (blueprint !== this.session.blueprint) return;
        const { actor, runtime } = await this.api.createActor(blueprint, { renderSheet: true, artwork });
        globalThis.ui?.notifications?.info?.(localize("PF2E_CREATURE_FORGE.Notifications.ActorCreated", `Created ${actor?.name ?? "creature"}.`));
        const runtimeDiagnostics = runtime?.creatureForge?.diagnostics ?? [];
        if (runtimeDiagnostics.length) {
          globalThis.ui?.notifications?.warn?.(localize(
            "PF2E_CREATURE_FORGE.Notifications.RuntimePartial",
            "The creature was created, but one or more optional runtime integrations could not be initialized. Check the console/API diagnostics."
          ));
        }
      }
      return;
    }

    if (event.type === "change" || (event.type === "input" && target.matches?.('input[name="name"], input[name="seed"], input[name="preferredSkills"], input[name="abilityFocus"], input[name="spellThemes"]'))) {
      if (event.type === "change" && target.matches?.('input[data-cf-source-toggle]')) {
        await this.#applySourceSelection();
        return;
      }
      this.#syncRequestFromForm();
      if (event.type === "change" && target.matches?.('select[name="category"], input[name="mythicEnabled"]')) this.#render();
      await this.#emitChange("request-change");
    }
  }

  async #mountActiveEffectEditor() {
    this.effectEditor?.unmount?.();
    this.effectEditor = null;
    if (!this.activeEffectId || !this.root || !this.capabilities.effectEditing) return;
    const resource = this.session.blueprint?.resources?.effects?.find((entry) => entry.id === this.activeEffectId);
    const host = this.root.querySelector(`[data-cf-effect-editor-host="${globalThis.CSS?.escape ? globalThis.CSS.escape(this.activeEffectId) : this.activeEffectId.replaceAll('"', '\\"')}"]`);
    const effectApi = this.api.integrations.getEffectApi?.();
    if (!resource || !(host instanceof HTMLElement) || !effectApi?.ui?.effectEditor?.create) return;
    const definition = deepClone(resource.definition);
    if (resource.nameKey) definition.name = localize(resource.nameKey, definition.name ?? resource.name);
    if (!String(definition.description ?? "").trim() && resource.descriptionKey) {
      const localizedDescription = localize(resource.descriptionKey, "");
      if (localizedDescription && localizedDescription !== resource.descriptionKey) definition.description = localizedDescription;
    }
    this.effectEditor = effectApi.ui.effectEditor.create({
      definition,
      layout: "compact",
      onChange: (session) => {
        const updated = session.buildDefinition({ api: effectApi });
        resource.definition = deepClone(updated);
        resource.name = updated.name ?? resource.name;
        this.session.dirty = true;
        this.#emitChange("effect-change");
      }
    });
    try {
      await this.effectEditor.mount(host);
    } catch (error) {
      console.error("pf2e-creature-forge | Could not mount embedded Effect Editor.", error);
      host.innerHTML = `<p class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.EffectEditorUnavailable", "Effect Editor could not be opened."))}</p>`;
    }
  }

  async #mountActiveAuraEditor() {
    this.auraEditor?.unmount?.();
    this.auraEditor = null;
    if (!this.activeAuraId || !this.root || !this.capabilities.auraEditing) return;
    const resource = this.session.blueprint?.resources?.auras?.find((entry) => entry.id === this.activeAuraId);
    const escaped = globalThis.CSS?.escape ? globalThis.CSS.escape(this.activeAuraId) : this.activeAuraId.replaceAll('"', '\"');
    const host = this.root.querySelector(`[data-cf-aura-editor-host="${escaped}"]`);
    const auraApi = this.api.integrations.getAuraApi?.();
    if (!resource || !(host instanceof HTMLElement) || !auraApi?.ui?.auraEditor?.create) return;
    const definition = localizeAuraResourceDefinition(resource);
    this.auraEditor = auraApi.ui.auraEditor.create({
      definition,
      layout: "full",
      context: { usage: "creature-forge", creatureLevel: this.session.blueprint?.identity?.level ?? 0 },
      onChange: () => {
        resource.definition = deepClone(this.auraEditor.value);
        resource.name = resource.definition?.name ?? resource.name;
        this.session.dirty = true;
        this.#emitChange("aura-change");
      }
    });
    try {
      await this.auraEditor.mount(host, { layout: "full" });
    } catch (error) {
      console.error("pf2e-creature-forge | Could not mount embedded Aura Editor.", error);
      host.innerHTML = `<p class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.AuraEditorUnavailable", "Aura Editor could not be opened."))}</p>`;
    }
  }

  async #mountActiveAfflictionEditor() {
    this.afflictionEditor?.unmount?.();
    this.afflictionEditor = null;
    if (!this.activeAfflictionId || !this.root || !this.capabilities.afflictionEditing) return;
    const resource = this.session.blueprint?.resources?.afflictions?.find((entry) => entry.id === this.activeAfflictionId);
    const escaped = globalThis.CSS?.escape ? globalThis.CSS.escape(this.activeAfflictionId) : this.activeAfflictionId.replaceAll('"', '\"');
    const host = this.root.querySelector(`[data-cf-affliction-editor-host="${escaped}"]`);
    const afflictionApi = this.api.integrations.getAfflictionApi?.();
    if (!resource || !(host instanceof HTMLElement) || !afflictionApi?.ui?.afflictionEditor?.create) return;
    const definition = localizeAfflictionResourceDefinition(resource);
    this.afflictionEditor = afflictionApi.ui.afflictionEditor.create({
      definition,
      mode: this.mode === "view" ? "view" : "edit",
      onChange: () => {
        resource.definition = deepClone(this.afflictionEditor.value);
        resource.name = resource.definition?.name ?? resource.name;
        if (resource.source?.sourceKind === "affliction-forge-library") {
          resource.source = { ...(resource.source ?? {}), detached: true };
          resource.templateUuid = null;
        }
        this.session.dirty = true;
        this.#emitChange("affliction-change");
      }
    });
    try {
      await this.afflictionEditor.mount(host);
    } catch (error) {
      console.error("pf2e-creature-forge | Could not mount embedded Affliction Editor.", error);
      host.innerHTML = `<p class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.AfflictionEditorUnavailable", "Affliction Editor could not be opened."))}</p>`;
    }
  }

  #render({ captureScroll = true } = {}) {
    if (!this.container) return;
    if (!this.capabilities.sourceSelection) this.activeTab = "creature";
    // When an embedded Effect Editor is active the normal creature scroll area is
    // hidden. Browsers report that hidden element at scrollTop 0 in some layouts.
    // Never let that synthetic zero overwrite the position captured when effect
    // editing was opened, otherwise closing the Effect Editor jumps to the top.
    const previousRenderWasSubeditorMode = Boolean(this.root?.classList?.contains("cf-subeditor-mode"));
    if (captureScroll && this.scrollElement && !previousRenderWasSubeditorMode) {
      this.tabScrollPositions[this.activeTab] = this.scrollElement.scrollTop;
    }
    if (captureScroll && !previousRenderWasSubeditorMode && this.root?.querySelector?.('[data-cf-tab-panel="creature"].active') && this.root?.querySelector?.("[data-cf-concept-scroll]")) {
      this.panelScrollPositions.concept = this.root.querySelector("[data-cf-concept-scroll]").scrollTop;
      this.panelScrollPositions.generated = this.root.querySelector("[data-cf-generated-scroll]")?.scrollTop ?? 0;
    }
    if (captureScroll && !previousRenderWasSubeditorMode && this.activeTab === "sources" && this.root) {
      this.panelScrollPositions.sources = this.root.querySelector(".cf-sources-panel")?.scrollTop ?? this.panelScrollPositions.sources;
      for (const list of this.root.querySelectorAll("[data-cf-source-list]")) this.sourceListScrollPositions[list.dataset.cfSourceList] = list.scrollTop;
    }
    // Restore keyboard focus after a source checkbox triggers a full form refresh.
    const focusedSource = this.root?.contains?.(globalThis.document?.activeElement)
      ? globalThis.document.activeElement?.closest?.("[data-cf-source-group]")
        ? { group: globalThis.document.activeElement.closest("[data-cf-source-group]").dataset.cfSourceGroup,
            name: globalThis.document.activeElement.name ?? "", value: globalThis.document.activeElement.value ?? "",
            action: globalThis.document.activeElement.dataset.cfAction ?? "" }
        : null
      : null;
    const previousScrollTop = this.tabScrollPositions[this.activeTab] ?? 0;
    if (this.boundHandler && this.root) {
      this.root.removeEventListener("change", this.boundHandler);
      this.root.removeEventListener("input", this.boundHandler);
      this.root.removeEventListener("click", this.boundHandler);
      this.boundHandler = null;
    }

    const request = this.session.request;
    const blueprint = this.session.blueprint;
    const validation = this.validate();
    const disabled = this.mode === "view" ? "disabled" : "";
    const focusSelected = new Set(request.abilities.focus ?? []);
    const focusGroups = ABILITY_FOCUS_GROUPS.map((group) => `<div class="cf-focus-group">
      <span class="cf-focus-heading">${escapeHtml(localize(`PF2E_CREATURE_FORGE.FocusGroup.${group.id}`, group.id))}</span>
      <div class="cf-focus-choices">${group.tags.map((tag) => `<label class="cf-focus-choice">
        <input type="checkbox" name="abilityFocusChoice" value="${escapeHtml(tag)}" ${focusSelected.has(tag) ? "checked" : ""} ${disabled}>
        <span class="cf-focus-indicator" aria-hidden="true"></span>
        <span class="cf-focus-name">${escapeHtml(localize(`PF2E_CREATURE_FORGE.FocusTag.${tag}`, tag.replaceAll("-", " ")))}</span>
      </label>`).join("")}</div>
    </div>`).join("");
    const canGenerate = this.capabilities.generation && this.mode !== "view";
    const canCreateActor = this.capabilities.actorCreation && this.mode !== "view";
    const compendiumSources = this.api.sources.listCompendiums({ documentName: "Actor" });
    const compendiumLabels = new Map(compendiumSources.map((entry) => [entry.id, entry.label]));
    const sourceChoices = (entries) => entries.map((entry) => ({
      id: String(entry.id),
      label: String(entry.label),
      suffix: entry.packageName ? ` · ${entry.packageName}` : ""
    }));
    const sourceGroup = (name, title, entries, selected, hint) => {
      const selectedIds = new Set(selected);
      const checkedCount = entries.filter((entry) => selectedIds.has(entry.id)).length;
      const btnDisabled = disabled || !entries.length ? "disabled" : "";
      return `<fieldset class="cf-source-group cf-wide" data-cf-source-group="${name}" ${disabled}>
        <legend>${escapeHtml(title)}</legend>
        <div class="cf-source-toolbar">
          <span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.SourcesSelected", "Selected"))}: ${checkedCount}/${entries.length}</span>
          <div><button type="button" data-cf-action="select-all-sources" ${btnDisabled}>${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.SelectAllSources", "All"))}</button>
          <button type="button" data-cf-action="clear-sources" ${btnDisabled}>${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.ClearSources", "None"))}</button></div>
        </div>
        <div class="cf-source-list" data-cf-source-list="${name}">
          ${entries.length ? entries.map((entry) => `<label class="cf-source-choice">
            <input type="checkbox" data-cf-source-toggle name="${name}" value="${escapeHtml(entry.id)}" ${selectedIds.has(entry.id) ? "checked" : ""} ${disabled}>
            <span>${escapeHtml(entry.label)}<small>${escapeHtml(entry.suffix)}</small></span>
          </label>`).join("") : `<span class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.NoSourcesFound", "No sources available"))}</span>`}
        </div>
        <small class="cf-source-hint">${escapeHtml(hint)}</small>
      </fieldset>`;
    };
    const spellCompendiumSources = this.api.spells?.listCompendiums?.() ?? [];
    const selectedSpellSources = request.sources.explicitSelection
      ? request.sources.spells : (request.sources.spells?.length ? request.sources.spells : (this.api.spells?.getDefaultSourceIds?.() ?? []));
    const lootCompendiumSources = this.api.loot?.listCompendiums?.() ?? [];
    const selectedLootSources = request.sources.loot ?? [];
    const abilityLibraries = this.api.content.listAbilityLibraries();
    const selectedAbilityLibraries = request.sources.explicitSelection
      ? request.sources.abilities : (request.sources.abilities?.length ? request.sources.abilities : this.api.content.getDefaultAbilityLibraryIds());
    const abilityLibraryEntries = abilityLibraries.map((library) => {
      const moduleTitle = globalThis.game?.modules?.get?.(library.moduleId)?.title ?? library.moduleId;
      const label = localize(library.labelKey, library.label ?? library.id);
      const suffix = library.moduleId && library.moduleId !== "pf2e-creature-forge" ? ` · ${moduleTitle}` : "";
      return { id: library.id, label: `${label}${suffix} · ${library.abilityCount} ${localize("PF2E_CREATURE_FORGE.Component.Abilities", "abilities")}` };
    });
    const auraLibraries = this.api.content.listAuraLibraries?.() ?? [];
    const selectedAuraLibraries = request.sources.explicitSelection
      ? request.sources.auras : (request.sources.auras?.length ? request.sources.auras : (this.api.content.getDefaultAuraLibraryIds?.() ?? []));
    const auraLibraryEntries = auraLibraries.map((library) => {
      const moduleTitle = globalThis.game?.modules?.get?.(library.moduleId)?.title ?? library.moduleId;
      const label = localize(library.labelKey, library.label ?? library.id);
      const suffix = library.moduleId && library.moduleId !== "pf2e-creature-forge" ? ` · ${moduleTitle}` : "";
      return { id: library.id, label: `${label}${suffix} · ${library.auraCount} ${localize("PF2E_CREATURE_FORGE.Component.Auras", "auras")}` };
    });
    const afflictionLibraries = this.api.content.listAfflictionLibraries?.() ?? [];
    const selectedAfflictionLibraries = request.sources.explicitSelection
      ? request.sources.afflictions : (request.sources.afflictions?.length ? request.sources.afflictions : (this.api.content.getDefaultAfflictionLibraryIds?.() ?? []));
    const afflictionLibraryEntries = afflictionLibraries.map((library) => {
      const moduleTitle = globalThis.game?.modules?.get?.(library.moduleId)?.title ?? library.moduleId;
      const label = localize(library.labelKey, library.label ?? library.id);
      const isAfflictionForge = library.source?.sourceKind === "affliction-forge-library";
      const suffix = isAfflictionForge
        ? ` · ${localize("PF2E_CREATURE_FORGE.Source.AfflictionForge", "Affliction Forge")}`
        : library.moduleId && library.moduleId !== "pf2e-creature-forge" ? ` · ${moduleTitle}` : "";
      const countSuffix = isAfflictionForge && library.source?.loaded !== true
        ? ""
        : ` · ${library.afflictionCount} ${localize("PF2E_CREATURE_FORGE.Component.Afflictions", "afflictions")}`;
      return { id: library.id, label: `${label}${suffix}${countSuffix}` };
    });
    const categories = this.api.sources.listContent("category", { selectedSources: request.sources.categories }).map((entry) => ({
      value: entry.slug ?? entry.id,
      label: `${localize(entry.label, entry.slug ?? entry.id)}${entry.discoveredSources?.length ? ` · ${entry.discoveredSources.map((id) => compendiumLabels.get(id) ?? id).join(", ")}` : ""}`,
      discoveredSources: entry.discoveredSources ?? []
    }));
    const subtypeDefinitions = this.api.sources.listContent("subtype", { selectedSources: request.sources.subtypes })
      .map((entry) => ({
        value: entry.slug ?? entry.id,
        label: `${localize(entry.label, entry.slug ?? entry.id)}${entry.discoveredSources?.length ? ` · ${entry.discoveredSources.map((id) => compendiumLabels.get(id) ?? id).join(", ")}` : ""}`,
        supportedCategories: entry.supports?.categories ?? entry.selection?.categories ?? [],
        discoveredSources: entry.discoveredSources ?? []
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const selectedSubtypeSet = new Set(request.identity.subtypes ?? []);
    const subtypeOptions = subtypeDefinitions.map((entry) => {
      const incompatible = entry.supportedCategories.length && !entry.supportedCategories.includes(request.identity.category);
      return `<option value="${escapeHtml(entry.value)}"${selectedSubtypeSet.has(entry.value) ? " selected" : ""}${incompatible ? ' data-incompatible="true"' : ""}>${escapeHtml(entry.label)}${incompatible ? ` · ${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.OtherCategory", "other category"))}` : ""}</option>`;
    }).join("");
    const integrationStatus = this.api.integrations.getStatus();
    const statusRows = Object.entries(integrationStatus).map(([key, status]) => {
      const state = status.complete ? "ready" : status.active ? "partial" : "missing";
      return `<li class="cf-integration ${state}"><span>${escapeHtml(localize(`PF2E_CREATURE_FORGE.Integration.${key}`, key))}</span><strong>${escapeHtml(status.version || "—")}</strong></li>`;
    }).join("");
    const diagnostics = [...(validation.request.issues ?? []), ...(validation.blueprint.issues ?? [])];
    const diagnosticsHtml = diagnostics.length
      ? `<ul class="cf-diagnostics">${diagnostics.map((entry) => `<li class="${entry.level}">${escapeHtml(entry.message)}</li>`).join("")}</ul>`
      : `<p class="cf-ok">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Valid", "Blueprint valid"))}</p>`;

    const sectionControls = (scope, { reroll = true } = {}) => {
      if (!canGenerate || !blueprint) return "";
      const locked = sectionLocked(blueprint, scope);
      const rerollBlocked = !canRerollSection(blueprint, scope);
      const lockTitle = localize(locked ? "PF2E_CREATURE_FORGE.Action.Unlock" : "PF2E_CREATURE_FORGE.Action.Lock", locked ? "Unlock" : "Lock");
      const rerollTitle = localize("PF2E_CREATURE_FORGE.Editor.RerollSection", "Reroll only this section");
      return `<span class="cf-section-controls" data-cf-section="${escapeHtml(scope)}">
        <button type="button" class="cf-icon-button cf-section-lock${locked ? " is-locked" : ""}" data-cf-action="toggle-section-lock" title="${escapeHtml(lockTitle)}" aria-label="${escapeHtml(lockTitle)}"><i class="fa-solid ${locked ? "fa-lock" : "fa-lock-open"}"></i></button>
        ${reroll ? `<button type="button" class="cf-icon-button" data-cf-action="reroll-section" title="${escapeHtml(rerollTitle)}" aria-label="${escapeHtml(rerollTitle)}" ${rerollBlocked ? "disabled" : ""}><i class="fa-solid fa-dice"></i></button>` : ""}
      </span>`;
    };
    const numericControl = (path, value, { sign = false } = {}) => {
      const rendered = sign ? signed(value) : (Number.isFinite(Number(value)) ? String(value) : "—");
      if (!canGenerate || !blueprint || !Number.isFinite(Number(value))) return escapeHtml(rendered);
      const lower = localize("PF2E_CREATURE_FORGE.Editor.DecreaseValue", "Decrease value");
      const higher = localize("PF2E_CREATURE_FORGE.Editor.IncreaseValue", "Increase value");
      const stat = escapeHtml(path);
      return `<span class="cf-number-control"><button type="button" data-cf-action="adjust-number" data-cf-stat-path="${stat}" data-cf-delta="-1" aria-label="${escapeHtml(lower)}" title="${escapeHtml(lower)}">−</button><span class="cf-number-value">${escapeHtml(rendered)}</span><button type="button" data-cf-action="adjust-number" data-cf-stat-path="${stat}" data-cf-delta="1" aria-label="${escapeHtml(higher)}" title="${escapeHtml(higher)}">+</button></span>`;
    };

    const abilityFields = ABILITIES.map((ability) => `
      <label><span>${escapeHtml(localize(`PF2E_CREATURE_FORGE.Field.${ability.toUpperCase()}`, ability.toUpperCase()))}</span>
        <select name="${ability}" ${disabled}>${rankOptions(request.attributes[ability], RANKS.ATTRIBUTE)}</select>
      </label>`).join("");

    const abilityPreview = ABILITIES.map((ability) => {
      const stat = blueprint?.statistics?.abilities?.[ability];
      return `<div><dt>${escapeHtml(localize(`PF2E_CREATURE_FORGE.Field.${ability.toUpperCase()}`, ability.toUpperCase()))}</dt><dd>${numericControl(`statistics.abilities.${ability}.value`, stat?.value, { sign: true })} <small>${escapeHtml(rankLabel(stat?.rank))}</small></dd></div>`;
    }).join("");

    const skillRows = Object.values(blueprint?.statistics?.skills ?? {}).map((skill) => `
      <li class="cf-compact-row"><strong>${escapeHtml(skillLabel(skill.slug))}</strong><span>${numericControl(`statistics.skills.${skill.slug}.value`, skill.value, { sign: true })} <small>${escapeHtml(rankLabel(skill.rank))}</small></span></li>`).join("");
    const movementRows = [
      { type: "land", value: blueprint?.statistics?.speed?.land },
      ...(blueprint?.statistics?.speed?.other ?? [])
    ].filter((entry) => Number(entry?.value) > 0).map((entry) => `
      <li class="cf-compact-row"><strong>${escapeHtml(movementLabel(entry.type))}</strong><span>${Number(entry.value)} ft.</span></li>`).join("");
    const senseRows = (blueprint?.statistics?.senses ?? []).map((sense) => `
      <li class="cf-compact-row"><strong>${escapeHtml(senseLabel(sense.type))}</strong><span>${sense.range ? `${Number(sense.range)} ft. · ` : ""}${escapeHtml(localize(`PF2E_CREATURE_FORGE.Acuity.${sense.acuity}`, sense.acuity ?? ""))}</span></li>`).join("");

    const attackRows = (blueprint?.combat?.attacks ?? []).map((attack, index) => `
      <li class="cf-attack-row">
        <div><strong>${escapeHtml(attackNameLabel(attack))}</strong><small>${escapeHtml(localize(`PF2E_CREATURE_FORGE.AttackProfile.${attack.profile}`, attack.profile))} · ${escapeHtml(localize(`PF2E_CREATURE_FORGE.AttackKind.${attack.kind}`, attack.kind))}</small></div>
        <div class="cf-attack-numbers"><span>${numericControl(`combat.attacks.${index}.attack.value`, attack.attack.value, { sign: true })} <small>${escapeHtml(rankLabel(attack.attack.rank))}</small></span><span>${escapeHtml(attack.damage.formula)} ${escapeHtml(damageTypeLabel(attack.damage.type))} <small>${escapeHtml(rankLabel(attack.damage.rank))}</small></span></div>
      </li>`).join("");

    const spellcastingEntry = blueprint?.combat?.spellcasting?.[0] ?? null;
    const spellRows = (spellcastingEntry?.spells ?? []).map((spell) => {
      const sourceLabel = spell.source?.compendiumLabel ?? spell.source?.label ?? spell.compendiumId ?? "";
      return `<article class="cf-spell-row${spell.locked ? " locked" : ""}" data-spell-id="${escapeHtml(spell.id)}">
        <div class="cf-spell-main"><img src="${escapeHtml(spell.img ?? "icons/svg/book.svg")}" alt=""><div><strong>${escapeHtml(spell.name)}</strong><small>${escapeHtml(spellRankLabel(spell))}${sourceLabel ? ` · ${escapeHtml(sourceLabel)}` : ""}</small>${spell.themes?.length ? `<div class="cf-spell-tags">${spell.themes.slice(0, 5).map((theme) => `<span>${escapeHtml(traitLabel(theme))}</span>`).join("")}</div>` : ""}</div></div>
        <div class="cf-ability-controls">
          ${canGenerate ? `<button type="button" class="cf-icon-button" data-cf-action="toggle-spell-lock" title="${escapeHtml(localize(spell.locked ? "PF2E_CREATURE_FORGE.Action.Unlock" : "PF2E_CREATURE_FORGE.Action.Lock", spell.locked ? "Unlock" : "Lock"))}"><i class="fa-solid ${spell.locked ? "fa-lock" : "fa-lock-open"}"></i></button>` : ""}
          ${canGenerate && !spell.locked && !spellcastingEntry?.locked && !sectionLocked(blueprint, "spellcasting") ? `<button type="button" class="cf-icon-button" data-cf-action="reroll-spell" title="${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.RerollSpell", "Reroll spell"))}"><i class="fa-solid fa-dice"></i></button>` : ""}
        </div>
      </article>`;
    }).join("");

    const effectResources = new Map((blueprint?.resources?.effects ?? []).map((resource) => [resource.id, resource]));
    const effectIntegrationReady = Boolean(integrationStatus?.effect?.ready && this.api.integrations.getEffectApi?.()?.ui?.effectEditor?.create);
    const abilityRows = (blueprint?.abilities ?? []).map((ability) => {
      const linkedEffects = (ability.applications ?? [])
        .filter((application) => application.type === "effect" && application.ref)
        .map((application) => ({ application, resource: effectResources.get(application.ref) }))
        .filter(({ resource }) => resource);
      const effectButtons = linkedEffects.map(({ application, resource }) => {
        const label = localize(resource.nameKey, resource.definition?.name ?? resource.name ?? resource.id);
        return `<button type="button" class="cf-effect-link" data-cf-action="edit-ability-effect" data-effect-id="${escapeHtml(resource.id)}" ${!effectIntegrationReady || !this.capabilities.effectEditing ? "disabled" : ""}><i class="fa-solid fa-wand-magic-sparkles"></i> ${escapeHtml(label)} <small>${escapeHtml(effectTimingLabel(application.timing))}</small></button>`;
      }).join("");
      const sourceLabel = contentSourceLabel(ability.source);
      const source = sourceLabel ? `<small class="cf-ability-source">${escapeHtml(sourceLabel)}</small>` : "";
      const power = Number(ability.powerCost ?? 0) > 0 ? `<small class="cf-ability-power">${escapeHtml(localize("PF2E_CREATURE_FORGE.Ability.Power", "Power"))} ${Number(ability.powerCost)}</small>` : "";
      const signature = ability.signature?.kind ? `<small class="cf-ability-signature"><i class="fa-solid fa-star"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Signature.Badge", "Signature"))}</small>` : "";
      const mechanics = abilityMechanicsLabel(ability);
      return `<article class="cf-ability-card${ability.locked ? " locked" : ""}${ability.signature?.kind ? " signature" : ""}" data-ability-id="${escapeHtml(ability.id)}">
        <header><div><strong>${escapeHtml(abilityNameLabel(ability))}</strong><small>${escapeHtml(abilityTypeLabel(ability))} · ${escapeHtml(localize(`PF2E_CREATURE_FORGE.AbilityCategory.${ability.category}`, ability.category ?? ""))}</small>${source}${power}${signature}</div>
        <div class="cf-ability-controls">
          ${this.capabilities.generation && this.mode !== "view" ? `<button type="button" class="cf-icon-button" data-cf-action="toggle-ability-lock" title="${escapeHtml(localize(ability.locked ? "PF2E_CREATURE_FORGE.Action.Unlock" : "PF2E_CREATURE_FORGE.Action.Lock", ability.locked ? "Unlock" : "Lock"))}"><i class="fa-solid ${ability.locked ? "fa-lock" : "fa-lock-open"}"></i></button>` : ""}
          ${canGenerate && !ability.locked && !sectionLocked(blueprint, "abilities") ? `<button type="button" class="cf-icon-button" data-cf-action="reroll-ability" title="${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.RerollAbility", "Reroll ability"))}"><i class="fa-solid fa-dice"></i></button>` : ""}
        </div></header>
        <p>${escapeHtml(abilityDescriptionLabel(ability))}</p>
        ${mechanics ? `<p class="cf-ability-mechanics"><strong>${escapeHtml(localize("PF2E_CREATURE_FORGE.Signature.Mechanics", "Mechanics"))}:</strong> ${escapeHtml(mechanics)}</p>` : ""}
        ${ability.traits?.length ? `<div class="cf-ability-tags">${ability.traits.map((trait) => `<span>${escapeHtml(traitLabel(trait))}</span>`).join("")}</div>` : ""}
        ${effectButtons ? `<div class="cf-ability-effects">${effectButtons}</div>` : ""}
      </article>`;
    }).join("");
    const auraIntegrationReady = Boolean(integrationStatus?.aura?.ready && this.api.integrations.getAuraApi?.()?.ui?.auraEditor?.create);
    const afflictionIntegrationReady = Boolean(integrationStatus?.affliction?.ready && this.api.integrations.getAfflictionApi?.()?.ui?.afflictionEditor?.create);
    const auraRows = (blueprint?.resources?.auras ?? []).map((resource) => {
      const name = localize(resource.nameKey, resource.definition?.name ?? resource.name ?? resource.id);
      const description = localize(resource.descriptionKey, resource.description ?? resource.definition?.description ?? "");
      const sourceLabel = contentSourceLabel(resource.source);
      return `<article class="cf-special-card aura${resource.locked ? " locked" : ""}" data-aura-id="${escapeHtml(resource.id)}">
        <header><div><strong>${escapeHtml(name)}</strong><small>${escapeHtml(localize("PF2E_CREATURE_FORGE.SpecialFeature.Aura", "Aura"))} · ${Number(resource.definition?.radius ?? 0)} ft.${sourceLabel ? ` · ${escapeHtml(sourceLabel)}` : ""}</small></div>
        <div class="cf-ability-controls">
          ${canGenerate ? `<button type="button" class="cf-icon-button" data-cf-action="toggle-aura-lock" title="${escapeHtml(localize(resource.locked ? "PF2E_CREATURE_FORGE.Action.Unlock" : "PF2E_CREATURE_FORGE.Action.Lock", resource.locked ? "Unlock" : "Lock"))}"><i class="fa-solid ${resource.locked ? "fa-lock" : "fa-lock-open"}"></i></button>` : ""}
          ${canGenerate && !resource.locked && !sectionLocked(blueprint, "auras") ? `<button type="button" class="cf-icon-button" data-cf-action="reroll-auras" title="${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.RerollAura", "Reroll aura"))}"><i class="fa-solid fa-dice"></i></button>` : ""}
        </div></header>
        ${description ? `<p>${escapeHtml(description)}</p>` : ""}
        <footer><span class="cf-ability-power">${escapeHtml(localize("PF2E_CREATURE_FORGE.Ability.Power", "Power"))} ${Number(resource.powerCost ?? 0)}</span><button type="button" data-cf-action="edit-aura" ${!auraIntegrationReady || !this.capabilities.auraEditing ? "disabled" : ""}><i class="fa-solid fa-circle-radiation"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.EditAura", "Edit aura"))}</button></footer>
      </article>`;
    }).join("");
    const afflictionRows = (blueprint?.resources?.afflictions ?? []).map((resource) => {
      const name = localize(resource.nameKey, resource.definition?.name ?? resource.name ?? resource.id);
      const description = localize(resource.descriptionKey, resource.description ?? resource.definition?.description ?? "");
      const type = localize(`PF2E_CREATURE_FORGE.AfflictionType.${resource.definition?.afflictionType ?? "disease"}`, resource.definition?.afflictionType ?? "disease");
      const sourceLabel = contentSourceLabel(resource.source);
      return `<article class="cf-special-card affliction${resource.locked ? " locked" : ""}" data-affliction-id="${escapeHtml(resource.id)}">
        <header><div><strong>${escapeHtml(name)}</strong><small>${escapeHtml(type)}${sourceLabel ? ` · ${escapeHtml(sourceLabel)}` : ""}</small></div>
        <div class="cf-ability-controls">
          ${canGenerate ? `<button type="button" class="cf-icon-button" data-cf-action="toggle-affliction-lock" title="${escapeHtml(localize(resource.locked ? "PF2E_CREATURE_FORGE.Action.Unlock" : "PF2E_CREATURE_FORGE.Action.Lock", resource.locked ? "Unlock" : "Lock"))}"><i class="fa-solid ${resource.locked ? "fa-lock" : "fa-lock-open"}"></i></button>` : ""}
          ${canGenerate && !resource.locked && !sectionLocked(blueprint, "afflictions") ? `<button type="button" class="cf-icon-button" data-cf-action="reroll-afflictions" title="${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.RerollAffliction", "Reroll affliction"))}"><i class="fa-solid fa-dice"></i></button>` : ""}
        </div></header>
        ${description ? `<p>${escapeHtml(description)}</p>` : ""}
        <footer><span class="cf-ability-power">${escapeHtml(localize("PF2E_CREATURE_FORGE.Ability.Power", "Power"))} ${Number(resource.powerCost ?? 0)}</span><button type="button" data-cf-action="edit-affliction" ${!afflictionIntegrationReady || !this.capabilities.afflictionEditing ? "disabled" : ""}><i class="fa-solid fa-biohazard"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.EditAffliction", "Edit affliction"))}</button></footer>
      </article>`;
    }).join("");

    const lootPlan = blueprint?.loot ?? null;
    const lootChannelRows = ["equipment", "signature", "salvage", "hoard"].map((channel) => {
      const entry = lootPlan?.channels?.[channel];
      if (!entry) return "";
      const label = localize(`PF2E_CREATURE_FORGE.Loot.Channel.${channel}`, channel);
      const status = entry.selected
        ? (entry.result ? localize("PF2E_CREATURE_FORGE.Loot.Status.Generated", "Generated") : localize("PF2E_CREATURE_FORGE.Loot.Status.Planned", "Planned"))
        : localize("PF2E_CREATURE_FORGE.Loot.Status.None", "None");
      const items = entry.result?.items ?? [];
      const salvage = entry.result?.entries ?? [];
      const names = [...items.slice(0, 3).map((item) => item?.name).filter(Boolean), ...salvage.slice(0, 3).map((item) => localize(item?.nameKey, item?.fallbackName ?? ""))].filter(Boolean);
      const count = items.length + salvage.length;
      const details = names.length ? names.join(", ") : count ? `${count}` : entry.reason ?? "";
      return `<article class="cf-loot-channel${entry.selected ? " selected" : ""}${entry.locked ? " locked" : ""}" data-loot-channel="${escapeHtml(channel)}"><div><strong>${escapeHtml(label)}</strong><small>${escapeHtml(status)}${entry.mode === "required" ? ` · ${escapeHtml(localize("PF2E_CREATURE_FORGE.Loot.Required", "required"))}` : ""}</small></div><span class="cf-loot-details">${escapeHtml(details || "—")}</span>${canGenerate ? `<div class="cf-ability-controls"><button type="button" class="cf-icon-button" data-cf-action="toggle-loot-lock" title="${escapeHtml(localize(entry.locked ? "PF2E_CREATURE_FORGE.Action.Unlock" : "PF2E_CREATURE_FORGE.Action.Lock", entry.locked ? "Unlock" : "Lock"))}"><i class="fa-solid ${entry.locked ? "fa-lock" : "fa-lock-open"}"></i></button>${!entry.locked && !sectionLocked(blueprint, "loot") ? `<button type="button" class="cf-icon-button" data-cf-action="reroll-loot-channel" title="${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.RerollLootChannel", "Reroll loot channel"))}"><i class="fa-solid fa-dice"></i></button>` : ""}</div>` : ""}</article>`;
    }).join("");

    const activeEffectResource = this.activeEffectId ? effectResources.get(this.activeEffectId) : null;
    const activeAuraResource = this.activeAuraId ? (blueprint?.resources?.auras ?? []).find((entry) => entry.id === this.activeAuraId) : null;
    const activeAfflictionResource = this.activeAfflictionId ? (blueprint?.resources?.afflictions ?? []).find((entry) => entry.id === this.activeAfflictionId) : null;
    const effectWorkspace = activeEffectResource ? `<section class="cf-effect-workspace" role="dialog" aria-modal="true" aria-label="${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.EffectEditor", "Effect Editor"))}">
      <header class="cf-effect-workspace-header">
        <div class="cf-effect-workspace-title">
          <span class="cf-effect-workspace-kicker"><i class="fa-solid fa-wand-magic-sparkles"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.AbilityEffect", "Ability effect"))}</span>
          <h3>${escapeHtml(localize(activeEffectResource.nameKey, activeEffectResource.definition?.name ?? activeEffectResource.name ?? activeEffectResource.id))}</h3>
          <p>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.EffectEditorLiveHint", "Changes are applied directly to the creature blueprint."))}</p>
        </div>
        <button type="button" class="cf-effect-close" data-cf-action="close-effect-editor" title="${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.CloseEffectEditor", "Close effect editor"))}"><i class="fa-solid fa-xmark"></i><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.BackToCreature", "Back to creature"))}</span></button>
      </header>
      <div class="cf-effect-workspace-body">
        <div class="cf-effect-editor-host cf-effect-editor-compact" data-cf-effect-editor-host="${escapeHtml(activeEffectResource.id)}"></div>
      </div>
    </section>` : "";

    const auraWorkspace = activeAuraResource ? `<section class="cf-effect-workspace cf-special-workspace aura cf-aura-workspace" role="dialog" aria-modal="true">
      <header class="cf-effect-workspace-header"><div class="cf-effect-workspace-title"><span class="cf-effect-workspace-kicker"><i class="fa-solid fa-circle-radiation"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.AuraEditor", "Aura Editor"))}</span><h3>${escapeHtml(localize(activeAuraResource.nameKey, activeAuraResource.definition?.name ?? activeAuraResource.name ?? activeAuraResource.id))}</h3><p>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.AuraEditorLiveHint", "Changes are applied directly to the creature blueprint."))}</p></div><button type="button" class="cf-effect-close" data-cf-action="close-aura-editor"><i class="fa-solid fa-xmark"></i><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.BackToCreature", "Back to creature"))}</span></button></header>
      <div class="cf-effect-workspace-body"><div class="cf-aura-editor-host" data-cf-aura-editor-host="${escapeHtml(activeAuraResource.id)}"></div></div></section>` : "";
    const afflictionWorkspace = activeAfflictionResource ? `<section class="cf-effect-workspace cf-special-workspace affliction cf-affliction-workspace" role="dialog" aria-modal="true">
      <header class="cf-effect-workspace-header"><div class="cf-effect-workspace-title"><span class="cf-effect-workspace-kicker"><i class="fa-solid fa-biohazard"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.AfflictionEditor", "Affliction Editor"))}</span><h3>${escapeHtml(localize(activeAfflictionResource.nameKey, activeAfflictionResource.definition?.name ?? activeAfflictionResource.name ?? activeAfflictionResource.id))}</h3><p>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.AfflictionEditorLiveHint", "Changes are applied directly to the creature blueprint."))}</p></div><button type="button" class="cf-effect-close" data-cf-action="close-affliction-editor"><i class="fa-solid fa-xmark"></i><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.BackToCreature", "Back to creature"))}</span></button></header>
      <div class="cf-effect-workspace-body"><div class="cf-affliction-editor-host" data-cf-affliction-editor-host="${escapeHtml(activeAfflictionResource.id)}"></div></div></section>` : "";
    const subeditorWorkspace = effectWorkspace || auraWorkspace || afflictionWorkspace;

    const immunityRows = affinityRows(blueprint?.defenses?.immunities ?? []);
    const resistanceRows = affinityRows(blueprint?.defenses?.resistances ?? [], { valued: true });
    const weaknessRows = affinityRows(blueprint?.defenses?.weaknesses ?? [], { valued: true });
    const hpAdjustment = Number(blueprint?.defenses?.hpAdjustment?.value ?? 0);

    this.effectEditor?.unmount?.();
    this.auraEditor?.unmount?.();
    this.afflictionEditor?.unmount?.();
    this.effectEditor = null;
    this.auraEditor = null;
    this.afflictionEditor = null;

    const validationState = validation.request.valid && validation.blueprint.valid ? "valid" : "invalid";

    this.container.innerHTML = `
      <section class="cf-editor cf-layout-${escapeHtml(this.layout)}${subeditorWorkspace ? " cf-subeditor-mode cf-effect-mode" : ""}" data-cf-editor data-cf-editor-contract="${EmbeddedCreatureEditor.CONTRACT_VERSION}">
        ${this.capabilities.sourceSelection ? `
          <nav class="cf-editor-tabs" role="tablist" aria-label="${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Tabs", "Creature Forge sections"))}">
            <button type="button" role="tab" data-cf-tab="creature" aria-selected="${this.activeTab === "creature"}" class="${this.activeTab === "creature" ? "active" : ""}"><i class="fa-solid fa-dragon"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Tab.Creature", "Creature"))}</button>
            <button type="button" role="tab" data-cf-tab="sources" aria-selected="${this.activeTab === "sources"}" class="${this.activeTab === "sources" ? "active" : ""}"><i class="fa-solid fa-book-open"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Tab.Sources", "Sources"))}</button>
          </nav>` : ""}
        <div class="cf-editor-scroll" data-cf-editor-scroll>
          <div class="cf-tab-panel ${this.activeTab === "creature" ? "active" : ""}" data-cf-tab-panel="creature" role="tabpanel">
            <div class="cf-grid">
          <section class="cf-panel cf-inputs" data-cf-concept-scroll>
            <h3>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Concept", "Concept"))}</h3>
            <div class="cf-form-grid">
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Name", "Name"))}</span><input name="name" type="text" value="${escapeHtml(request.identity.name)}" ${disabled}></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Level", "Level"))}</span><input name="level" type="number" min="-1" max="24" step="1" value="${request.identity.level}" ${disabled}></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Role", "Role"))}</span><select name="role" ${disabled}>${roleOptions(request.identity.role)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Category", "Category"))}</span><select name="category" ${disabled}>${categories.map((entry) => option(entry.value, entry.label, request.identity.category)).join("")}</select></label>
              <label class="cf-wide"><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Subtypes", "Subtypes"))}</span><select name="subtypes" multiple size="7" ${disabled}>${subtypeOptions}</select><small>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.SubtypeHint", "Select one or more subtypes. Category-specific entries are marked."))}</small></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Size", "Size"))}</span><select name="size" ${disabled}>${sizeOptions(request.identity.size)}</select></label>
              <label class="cf-checkbox-label cf-toggle-field cf-mythic-toggle"><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Mythic.Enabled", "Mythic creature"))}</span><input name="mythicEnabled" type="checkbox" ${request.mythic?.enabled ? "checked" : ""} ${disabled}></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Mythic.Role.Label", "Mythic role"))}</span><select name="mythicRole" ${disabled} ${request.mythic?.enabled ? "" : "disabled"}>${mythicRoleOptions(request.mythic?.role ?? "auto")}</select><small>${escapeHtml(localize("PF2E_CREATURE_FORGE.Mythic.Role.Hint", "Automatic maps the normal creature role to a mythic role template."))}</small></label>
            </div>

            <h3>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Attributes", "Attributes"))}</h3>
            <div class="cf-form-grid">${abilityFields}</div>

            <h3>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Defenses", "Defenses"))}</h3>
            <div class="cf-form-grid">
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.AC", "AC"))}</span><select name="ac" ${disabled}>${rankOptions(request.defenses.ac, RANKS.DEFENSE)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.HP", "HP"))}</span><select name="hp" ${disabled}>${rankOptions(request.defenses.hp, RANKS.HP)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Perception", "Perception"))}</span><select name="perception" ${disabled}>${rankOptions(request.defenses.perception, RANKS.SAVE)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Fortitude", "Fortitude"))}</span><select name="fortitude" ${disabled}>${rankOptions(request.defenses.saves.fortitude, RANKS.SAVE)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Reflex", "Reflex"))}</span><select name="reflex" ${disabled}>${rankOptions(request.defenses.saves.reflex, RANKS.SAVE)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Will", "Will"))}</span><select name="will" ${disabled}>${rankOptions(request.defenses.saves.will, RANKS.SAVE)}</select></label>
            </div>
            <div class="cf-form-grid cf-affinity-settings">
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.DefensiveAffinities", "Defensive affinities"))}</span><select name="affinityMode" ${disabled}>${["auto","off"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.AffinityMode.${value}`, value), request.defensiveAffinities.mode)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.AffinityHpCompensation", "HP compensation"))}</span><select name="affinityHpCompensation" ${disabled}>${["auto","off"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.AffinityHpCompensation.${value}`, value), request.defensiveAffinities.hpCompensation)).join("")}</select></label>
            </div>

            <h3>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Skills", "Skills"))}</h3>
            <div class="cf-form-grid">
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.SkillCount", "Skill count"))}</span><select name="skillCount" ${disabled}>${["role",0,1,2,3,4,5,6,7,8].map((value) => option(String(value), value === "role" ? localize("PF2E_CREATURE_FORGE.Editor.RoleDefault", "Role default") : String(value), String(request.skills.count))).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.PrimarySkillRank", "Best skill"))}</span><select name="primarySkillRank" ${disabled}>${rankOptions(request.skills.primaryRank, RANKS.SKILL)}</select></label>
              <label class="cf-wide"><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.PreferredSkills", "Preferred skills"))}</span><input name="preferredSkills" type="text" value="${escapeHtml((request.skills.preferred ?? []).join(", "))}" placeholder="athletics, stealth" ${disabled}></label>
            </div>

            <h3>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.MovementSenses", "Movement & Senses"))}</h3>
            <div class="cf-form-grid">
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Movement.land", "Land Speed"))}</span><select name="landSpeed" ${disabled}>${speedOptions(request.movement.land, { land: true })}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Movement.climb", "Climb"))}</span><select name="climbSpeed" ${disabled}>${speedOptions(request.movement.climb)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Movement.swim", "Swim"))}</span><select name="swimSpeed" ${disabled}>${speedOptions(request.movement.swim)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Movement.fly", "Fly"))}</span><select name="flySpeed" ${disabled}>${speedOptions(request.movement.fly)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Movement.burrow", "Burrow"))}</span><select name="burrowSpeed" ${disabled}>${speedOptions(request.movement.burrow)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Sense.low-light-vision", "Low-light vision"))}</span><select name="lowLightVision" ${disabled}>${triStateOptions(request.senses.lowLightVision)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Sense.darkvision", "Darkvision"))}</span><select name="darkvision" ${disabled}>${triStateOptions(request.senses.darkvision)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Sense.scent", "Scent"))}</span><select name="scent" ${disabled}>${triStateOptions(request.senses.scent)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.ScentRange", "Scent range"))}</span><input name="scentRange" type="number" min="5" max="300" step="5" value="${Number(request.senses.scentRange ?? 30)}" ${disabled}></label>
            </div>

            <h3>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Offense", "Offense"))}</h3>
            <div class="cf-form-grid">
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.AttackCount", "Attacks"))}</span><select name="attackCount" ${disabled}>${[0,1,2].map((value) => option(String(value), String(value), String(request.options.attackCount))).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.AttackKind", "Attack type"))}</span><select name="attackKind" ${disabled}>${["role","melee","ranged"].map((value) => option(value, localize(value === "role" ? "PF2E_CREATURE_FORGE.Editor.RoleDefault" : `PF2E_CREATURE_FORGE.AttackKind.${value}`, value), request.offense.kind)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.AttackRank", "Attack bonus"))}</span><select name="attackRank" ${disabled}>${rankOptions(request.offense.attack, RANKS.ATTACK)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.DamageRank", "Damage"))}</span><select name="damageRank" ${disabled}>${rankOptions(request.offense.damage, RANKS.DAMAGE)}</select></label>
              <label class="cf-wide"><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.DamageType", "Damage type"))}</span><select name="damageType" ${disabled}>${["auto","bludgeoning","piercing","slashing","acid","cold","electricity","fire","force","mental","poison","sonic","spirit","void","vitality"].map((value) => option(value, localize(value === "auto" ? "PF2E_CREATURE_FORGE.Field.Auto" : `PF2E_CREATURE_FORGE.DamageType.${value}`, value), request.offense.damageType)).join("")}</select></label>
            </div>

            <h3>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Spellcasting", "Spellcasting"))}</h3>
            <p class="cf-section-hint">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.SpellcastingHint", "Spellcasting is optional and selected thematically from the active spell compendiums."))}</p>
            <div class="cf-form-grid">
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.SpellcastingMode", "Spellcasting"))}</span><select name="spellcastingMode" ${disabled}>${["auto","none","required"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.SpellcastingMode.${value}`, value), request.spellcasting.mode)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.SpellcastingStyle", "Style"))}</span><select name="spellcastingStyle" ${disabled}>${["auto","innate","prepared","spontaneous"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.SpellStyle.${value}`, value), request.spellcasting.style)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.SpellTradition", "Tradition"))}</span><select name="spellTradition" ${disabled}>${["auto","arcane","divine","occult","primal"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.SpellTradition.${value}`, value), request.spellcasting.tradition)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.SpellDcRank", "Spell DC"))}</span><select name="spellDcRank" ${disabled}>${rankOptions(request.spellcasting.dcRank, ["moderate","high","extreme"], true)}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.SpellHighestRank", "Highest rank"))}</span><select name="spellHighestRank" ${disabled}>${option("auto", localize("PF2E_CREATURE_FORGE.Field.Auto", "Automatic"), request.spellcasting.highestRank)}${Array.from({length:10}, (_,i) => option(String(i+1), `${localize("PF2E_CREATURE_FORGE.Spell.Rank", "Rank")} ${i+1}`, request.spellcasting.highestRank)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.SpellBreadth", "Breadth"))}</span><select name="spellBreadth" ${disabled}>${["focused","standard","broad"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.SpellBreadth.${value}`, value), request.spellcasting.breadth)).join("")}</select></label>
              <label class="cf-wide"><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.SpellThemes", "Additional themes"))}</span><input name="spellThemes" type="text" value="${escapeHtml((request.spellcasting.themes ?? []).join(", "))}" placeholder="fire, fear, illusion" ${disabled}><small>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.SpellThemeHint", "Optional tags increase the weight of matching spells."))}</small></label>
            </div>

            <h3>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Abilities", "Abilities"))}</h3>
            <div class="cf-form-grid">
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.AbilityMode", "Ability generation"))}</span><select name="abilityMode" ${disabled}>${["auto","off"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.AbilityMode.${value}`, value), request.abilities.mode)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.AbilityCount", "Ability count"))}</span><select name="abilityCount" ${disabled}>${["role",0,1,2,3,4,5].map((value) => option(String(value), value === "role" ? localize("PF2E_CREATURE_FORGE.Editor.RoleDefault", "Role default") : String(value), String(request.abilities.count))).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.AbilityComplexity", "Complexity"))}</span><select name="abilityComplexity" ${disabled}>${["simple","standard","complex"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.AbilityComplexity.${value}`, value), request.abilities.complexity)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.AbilityPowerBudget", "Power budget"))}</span><select name="abilityPowerBudget" ${disabled}>${["auto",1,2,3,4,5,6,7,8,9,10,12,15,20].map((value) => option(String(value), value === "auto" ? localize("PF2E_CREATURE_FORGE.Field.Auto", "Automatic") : String(value), String(request.abilities.powerBudget ?? "auto"))).join("")}</select></label>
              <div class="cf-wide cf-focus-settings">
                <strong>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.AbilityFocus", "Focus tags"))}</strong>
                <small>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.AbilityFocusHint", "Matching tags increase selection weight; they are not hard filters."))}</small>
                ${focusGroups}
                <label class="cf-focus-extra"><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.AbilityFocusExtra", "Additional tags (comma-separated)"))}</span>
                  <input name="abilityFocus" type="text" value="${escapeHtml(additionalAbilityFocus(request.abilities.focus ?? []).join(", "))}" placeholder="counterattack, lightning" ${disabled}>
                </label>
              </div>
            </div>

            <h3>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.SpecialFeatures", "Special features"))}</h3>
            <p class="cf-section-hint">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.SpecialFeaturesHint", "Auras and afflictions are optional concept-driven features. Automatic generation can also choose none."))}</p>
            <div class="cf-form-grid cf-special-settings">
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.SpecialFrequency", "Automatic frequency"))}</span><select name="specialFrequency" ${disabled}>${["rare","normal","high"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.SpecialFrequency.${value}`, value), request.specialFeatures.frequency)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.AuraMode", "Auras"))}</span><select name="auraMode" ${disabled}>${["auto","none","required"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.SpecialFeatureMode.${value}`, value), request.specialFeatures.auras.mode)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.AfflictionMode", "Afflictions"))}</span><select name="afflictionMode" ${disabled}>${["auto","none","required"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.SpecialFeatureMode.${value}`, value), request.specialFeatures.afflictions.mode)).join("")}</select></label>
            </div>

            <h3>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Loot", "Loot & equipment"))}</h3>
            <p class="cf-section-hint">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.LootHint", "Loot is concept-driven. Carried equipment and signature items are added to the NPC; salvage and hoards remain deferred loot."))}</p>
            <div class="cf-form-grid cf-loot-settings">
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.LootMode", "Loot"))}</span><select name="lootMode" ${disabled}>${["auto","none","required"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.LootMode.${value}`, value), request.loot.mode)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Loot.Channel.equipment", "Carried equipment"))}</span><select name="lootEquipmentMode" ${disabled}>${["auto","none","required"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.LootMode.${value}`, value), request.loot.equipment.mode)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Loot.Channel.signature", "Signature item"))}</span><select name="lootSignatureMode" ${disabled}>${["auto","none","required"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.LootMode.${value}`, value), request.loot.signature.mode)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Loot.Channel.salvage", "Body salvage"))}</span><select name="lootSalvageMode" ${disabled}>${["auto","none","required"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.LootMode.${value}`, value), request.loot.salvage.mode)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Loot.Channel.hoard", "Hoard / environment"))}</span><select name="lootHoardMode" ${disabled}>${["auto","none","required"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.LootMode.${value}`, value), request.loot.hoard.mode)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.LootProfile", "Equipment profile"))}</span><select name="lootTreasureProfile" ${disabled}>${["poor","standard","rich","boss","hoard"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.Loot.Profile.${value}`, value), request.loot.treasureProfile)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.HoardProfile", "Hoard profile"))}</span><select name="lootHoardProfile" ${disabled}>${["poor","standard","rich","boss","hoard"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.Loot.Profile.${value}`, value), request.loot.hoardProfile)).join("")}</select></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.LootEnvironment", "Environment"))}</span><input name="lootEnvironment" type="text" value="${escapeHtml(request.loot.environment ?? "generic")}" ${disabled}></label>
              <label class="cf-checkbox-label"><input name="lootUseItemForge" type="checkbox" ${request.loot.useItemForge !== false ? "checked" : ""} ${disabled}><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.UseItemForge", "Use Item Forge for signature items"))}</span></label>
            </div>

            <h3>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Generation", "Generation"))}</h3>
            <div class="cf-form-grid">
              <label class="cf-wide"><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Seed", "Seed"))}</span><input name="seed" type="text" value="${escapeHtml(request.generation.seed)}" placeholder="${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.AutoSeed", "automatic"))}" ${disabled}></label>
              <label><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Variation", "Variation"))}</span><select name="variation" ${disabled}>${["conservative","balanced","experimental"].map((value) => option(value, localize(`PF2E_CREATURE_FORGE.Variation.${value}`, value), request.generation.variation)).join("")}</select></label>
            </div>

          </section>

          <section class="cf-panel cf-preview" data-cf-generated-scroll>
            <div class="cf-preview-header"><div><h3>${escapeHtml(blueprint?.identity?.name || localize("PF2E_CREATURE_FORGE.Untitled", "Creature"))}</h3><p>${escapeHtml(localize(`PF2E_CREATURE_FORGE.Role.${blueprint?.identity?.role}`, blueprint?.identity?.role ?? "custom"))} · ${escapeHtml(localize(`PF2E_CREATURE_FORGE.Size.${blueprint?.identity?.size}`, blueprint?.identity?.size ?? "med"))} · ${escapeHtml(blueprint?.identity?.traits?.join(", ") ?? "")}</p></div><span class="cf-level">${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Level", "Level"))} ${blueprint?.identity?.level ?? "—"}</span></div>

            ${canCreateActor && globalThis.game?.user?.isGM ? '<div class="cf-art-row" data-cf-art></div>' : ""}
            ${canGenerate ? `<p class="cf-preview-edit-hint"><i class="fa-solid fa-circle-info"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.PreviewEditHint", "Lock sections to keep them; dice reroll only that section; +/− adjusts a value."))}</p>` : ""}
            <div class="cf-heading-row"><h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Attributes", "Attributes"))}</h4>${sectionControls("statistics.abilities")}</div>
            <dl class="cf-stat-grid cf-ability-grid">${abilityPreview}</dl>

            <div class="cf-heading-row"><h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Defenses", "Defenses"))}</h4>${sectionControls("defenses")}</div>
            <dl class="cf-stat-grid">
              <div><dt>RK / AC</dt><dd>${numericControl("statistics.ac.value", blueprint?.statistics?.ac?.value)} <small>${escapeHtml(rankLabel(blueprint?.statistics?.ac?.rank))}</small></dd></div>
              <div><dt>TP / HP</dt><dd>${numericControl("statistics.hp.value", blueprint?.statistics?.hp?.value)} <small>${escapeHtml(rankLabel(blueprint?.statistics?.hp?.rank))}${hpAdjustment ? ` · ${escapeHtml(localize("PF2E_CREATURE_FORGE.Affinity.HpAdjustment", "affinity"))} ${hpAdjustment > 0 ? "+" : ""}${hpAdjustment}` : ""}</small> ${canGenerate && !sectionLocked(blueprint, "defenses") && !sectionLocked(blueprint, "statistics.hp") ? `<button type="button" class="cf-icon-button" title="Reroll HP" data-cf-action="reroll-hp"><i class="fa-solid fa-dice"></i></button>` : ""}${sectionControls("statistics.hp", { reroll: false })}</dd></div>
              <div><dt>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Perception", "Perception"))}</dt><dd>${numericControl("statistics.perception.value", blueprint?.statistics?.perception?.value, { sign: true })}</dd></div>
              <div><dt>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Fortitude", "Fortitude"))}</dt><dd>${numericControl("statistics.saves.fortitude.value", blueprint?.statistics?.saves?.fortitude?.value, { sign: true })}</dd></div>
              <div><dt>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Reflex", "Reflex"))}</dt><dd>${numericControl("statistics.saves.reflex.value", blueprint?.statistics?.saves?.reflex?.value, { sign: true })}</dd></div>
              <div><dt>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Will", "Will"))}</dt><dd>${numericControl("statistics.saves.will.value", blueprint?.statistics?.saves?.will?.value, { sign: true })}</dd></div>
            </dl>

            ${blueprint?.mythic?.enabled ? `<section class="cf-mythic-preview">
              <div class="cf-heading-row"><h4><i class="fa-solid fa-star"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Mythic.Title", "Mythic"))}</h4><span class="cf-budget-badge">${escapeHtml(localize("PF2E_CREATURE_FORGE.Mythic.Points", "Mythic Points"))} ${Number(blueprint.mythic?.points?.value ?? 3)}/${Number(blueprint.mythic?.points?.max ?? 3)}</span></div>
              <p><strong>${escapeHtml(localize(`PF2E_CREATURE_FORGE.Mythic.Role.${blueprint.mythic.role}`, blueprint.mythic.role))}</strong>${blueprint.mythic?.resilience?.length ? ` · ${escapeHtml(localize("PF2E_CREATURE_FORGE.Mythic.Resilience", "Mythic Resilience"))}: ${escapeHtml(blueprint.mythic.resilience.map((save) => localize(`PF2E_CREATURE_FORGE.Mythic.Save.${save}`, save)).join(", "))}` : ""}${Number(blueprint.mythic?.resistance ?? 0) > 0 ? ` · ${escapeHtml(localize("PF2E_CREATURE_FORGE.Mythic.Resistance", "Mythic Resistance"))} ${Number(blueprint.mythic.resistance)}` : ""}</p>
              <div class="cf-spell-tags">${(blueprint.mythic?.actions ?? []).map((entry) => `<span title="${escapeHtml(localize(entry.descriptionKey, entry.description ?? ""))}">${escapeHtml(localize(entry.nameKey, entry.name ?? entry.id))}</span>`).join("")}</div>
            </section>` : ""}

            <div class="cf-heading-row"><h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.DefensiveAffinities", "Immunities, Resistances & Weaknesses"))}</h4>${sectionControls("defenses.affinities")}</div>
            <div class="cf-affinity-preview">
              <div><strong>${escapeHtml(localize("PF2E_CREATURE_FORGE.Affinity.Immunities", "Immunities"))}</strong>${immunityRows ? `<ul class="cf-compact-list">${immunityRows}</ul>` : `<p class="cf-muted">—</p>`}</div>
              <div><strong>${escapeHtml(localize("PF2E_CREATURE_FORGE.Affinity.Resistances", "Resistances"))}</strong>${resistanceRows ? `<ul class="cf-compact-list">${resistanceRows}</ul>` : `<p class="cf-muted">—</p>`}</div>
              <div><strong>${escapeHtml(localize("PF2E_CREATURE_FORGE.Affinity.Weaknesses", "Weaknesses"))}</strong>${weaknessRows ? `<ul class="cf-compact-list">${weaknessRows}</ul>` : `<p class="cf-muted">—</p>`}</div>
            </div>

            <div class="cf-heading-row"><h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Skills", "Skills"))}</h4>${sectionControls("statistics.skills")}</div>
            ${skillRows ? `<ul class="cf-compact-list">${skillRows}</ul>` : `<p class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.NoSkills", "No skills generated."))}</p>`}

            <div class="cf-heading-row"><h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Movement", "Movement"))}</h4>${sectionControls("statistics.movement")}</div>
            <ul class="cf-compact-list">${movementRows}</ul>

            <div class="cf-heading-row"><h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Senses", "Senses"))}</h4>${sectionControls("statistics.senses")}</div>
            ${senseRows ? `<ul class="cf-compact-list">${senseRows}</ul>` : `<p class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.NoSpecialSenses", "No special senses."))}</p>`}

            <div class="cf-heading-row"><h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Attacks", "Attacks"))}</h4>${sectionControls("combat.attacks")}</div>
            ${(blueprint?.combat?.attacks?.length ?? 0) ? `<ul class="cf-attacks">${attackRows}</ul>` : `<p class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.NoAttacks", "No strikes generated."))}</p>`}

            <div class="cf-heading-row"><h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Spellcasting", "Spellcasting"))}</h4><div class="cf-heading-tools">${spellcastingEntry ? `<span class="cf-budget-badge">${escapeHtml(localize("PF2E_CREATURE_FORGE.Ability.Power", "Power"))} ${Number(spellcastingEntry.powerCost ?? 0)}</span>` : ""}${sectionControls("spellcasting")}</div></div>
            ${spellcastingEntry ? `<section class="cf-spellcasting-card${spellcastingEntry.locked ? " locked" : ""}">
              <div class="cf-spellcasting-summary">
                <strong>${escapeHtml(spellTraditionLabel(spellcastingEntry.tradition))} · ${escapeHtml(spellStyleLabel(spellcastingEntry.style))}</strong>
                <span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.SpellDc", "DC"))} ${numericControl("combat.spellcasting.0.dc", spellcastingEntry.dc)} · ${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.SpellAttack", "Attack"))} ${numericControl("combat.spellcasting.0.attack", spellcastingEntry.attack, { sign: true })} · ${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.SpellHighestRank", "Highest rank"))} ${Number(spellcastingEntry.highestRank ?? 1)} · ${escapeHtml(spellBreadthLabel(spellcastingEntry.breadth))}</span>
              </div>
              ${spellcastingEntry.themes?.length ? `<div class="cf-spell-tags">${spellcastingEntry.themes.map((theme) => `<span>${escapeHtml(traitLabel(theme))}</span>`).join("")}</div>` : ""}
              ${spellRows ? `<div class="cf-spell-list">${spellRows}</div>` : `<p class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.NoSpells", "No spells selected."))}</p>`}
            </section>` : `<p class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.NoSpellcasting", "No spellcasting generated."))}</p>`}

            <div class="cf-heading-row"><h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Abilities", "Abilities"))}</h4><div class="cf-heading-tools">${blueprint?.metadata?.abilityBudget ? `<span class="cf-budget-badge" title="${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.AbilityBudgetHint", "Power spent / budget"))}">${Number(blueprint.metadata.abilityBudget.spent ?? 0)}/${Number(blueprint.metadata.abilityBudget.limit ?? 0)}</span>` : ""}${sectionControls("abilities")}</div></div>
            ${(blueprint?.abilities?.length ?? 0) ? `<div class="cf-abilities">${abilityRows}</div>` : `<p class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.NoAbilities", "No abilities generated."))}</p>`}

            <div class="cf-special-budget-row">
              <strong>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.SpecialFeatures", "Special features"))}</strong>
              ${blueprint?.metadata?.specialFeatureBudget ? `<span class="cf-budget-badge" title="${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.SpecialBudgetHint", "Total special-feature power spent / shared budget"))}">${Number(blueprint.metadata.specialFeatureBudget.spent ?? 0)}/${Number(blueprint.metadata.specialFeatureBudget.limit ?? blueprint?.metadata?.abilityBudget?.limit ?? 0)}</span>` : ""}
            </div>
            <div class="cf-heading-row"><h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Auras", "Auras"))}</h4>${sectionControls("auras")}</div>
            ${auraRows ? `<div class="cf-special-list">${auraRows}</div>` : `<p class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.NoAura", "No aura generated."))}</p>`}

            <div class="cf-heading-row"><h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Afflictions", "Afflictions"))}</h4>${sectionControls("afflictions")}</div>
            ${afflictionRows ? `<div class="cf-special-list">${afflictionRows}</div>` : `<p class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.NoAffliction", "No affliction generated."))}</p>`}

            <div class="cf-heading-row"><h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Loot", "Loot & equipment"))}</h4>${sectionControls("loot")}</div>
            ${lootChannelRows ? `<div class="cf-loot-list">${lootChannelRows}</div>` : `<p class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.NoLoot", "No loot planned."))}</p>`}
            ${lootPlan?.summary ? `<div class="cf-loot-summary"><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Loot.Carried", "Carried"))}: ${Number(lootPlan.summary.carriedItemCount ?? 0)}</span><span>${escapeHtml(localize("PF2E_CREATURE_FORGE.Loot.Deferred", "Deferred"))}: ${Number(lootPlan.summary.deferredItemCount ?? 0)}</span></div>` : ""}

            <div class="cf-seed"><strong>${escapeHtml(localize("PF2E_CREATURE_FORGE.Field.Seed", "Seed"))}:</strong> <code>${escapeHtml(blueprint?.metadata?.seed ?? "—")}</code></div>

            <h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.PlannedComponents", "Planned components"))}</h4>
            <div class="cf-component-grid">
              <span>${blueprint?.combat?.attacks?.length ?? 0} ${escapeHtml(localize("PF2E_CREATURE_FORGE.Component.Attacks", "attacks"))}</span>
              <span>${blueprint?.abilities?.length ?? 0} ${escapeHtml(localize("PF2E_CREATURE_FORGE.Component.Abilities", "abilities"))}</span>
              <span>${blueprint?.combat?.spellcasting?.[0]?.spells?.length ?? 0} ${escapeHtml(localize("PF2E_CREATURE_FORGE.Component.Spells", "spells"))}</span>
              <span>${blueprint?.resources?.auras?.length ?? 0} ${escapeHtml(localize("PF2E_CREATURE_FORGE.Component.Auras", "auras"))}</span>
              <span>${blueprint?.resources?.afflictions?.length ?? 0} ${escapeHtml(localize("PF2E_CREATURE_FORGE.Component.Afflictions", "afflictions"))}</span>
              <span>${Number(blueprint?.loot?.summary?.carriedItemCount ?? 0)} ${escapeHtml(localize("PF2E_CREATURE_FORGE.Component.LootItems", "carried loot items"))}</span>
            </div>

            <h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Integrations", "Forge integrations"))}</h4>
            <ul class="cf-integrations">${statusRows}</ul>
            <h4>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Validation", "Validation"))}</h4>
            ${diagnosticsHtml}
          </section>
            </div>
          </div>
          ${this.capabilities.sourceSelection ? `
            <div class="cf-tab-panel ${this.activeTab === "sources" ? "active" : ""}" data-cf-tab-panel="sources" role="tabpanel">
              <section class="cf-panel cf-sources-panel">
                <div class="cf-tab-heading">
                  <div>
                    <h3>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.Sources", "Content sources"))}</h3>
                    <p>${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.SourcesHint", "Choose compendiums for category/subtype discovery, spell selection, and the ability, aura, and affliction libraries available to generation."))}</p>
                  </div>
                  <span class="cf-source-scope">${escapeHtml(localize(this.capabilities.persistSourceSelection ? "PF2E_CREATURE_FORGE.Editor.SourceSelectionScope.World" : "PF2E_CREATURE_FORGE.Editor.SourceSelectionScope.Host", this.capabilities.persistSourceSelection ? "Saved as world defaults." : "Used only by this editor/request."))}</span>
                </div>
                <div class="cf-form-grid cf-source-grid">
                  ${sourceGroup("categorySources", localize("PF2E_CREATURE_FORGE.Field.CategorySources", "Category compendiums"), sourceChoices(compendiumSources), request.sources.categories, localize("PF2E_CREATURE_FORGE.Editor.CategorySourceHint", "Selected NPC compendiums can contribute additional creature categories."))}
                  ${sourceGroup("subtypeSources", localize("PF2E_CREATURE_FORGE.Field.SubtypeSources", "Subtype compendiums"), sourceChoices(compendiumSources), request.sources.subtypes, localize("PF2E_CREATURE_FORGE.Editor.SubtypeSourceHint", "Traits observed on NPCs in the selected compendiums become additional subtype candidates."))}
                  ${sourceGroup("abilitySources", localize("PF2E_CREATURE_FORGE.Field.AbilitySources", "Ability libraries"), abilityLibraryEntries, selectedAbilityLibraries, localize("PF2E_CREATURE_FORGE.Editor.AbilitySourceHint", "Selected registered libraries contribute abilities and their linked effects. Loose API-registered abilities remain available."))}
                  ${sourceGroup("auraSources", localize("PF2E_CREATURE_FORGE.Field.AuraSources", "Aura libraries"), auraLibraryEntries, selectedAuraLibraries, localize("PF2E_CREATURE_FORGE.Editor.AuraSourceHint", "Selected registered libraries contribute aura definitions. Automatic generation may still choose no aura."))}
                  ${sourceGroup("afflictionSources", localize("PF2E_CREATURE_FORGE.Field.AfflictionSources", "Affliction libraries"), afflictionLibraryEntries, selectedAfflictionLibraries, localize("PF2E_CREATURE_FORGE.Editor.AfflictionSourceHint", "Selected registered libraries contribute poisons, diseases, curses, and other afflictions."))}
                  ${sourceGroup("spellSources", localize("PF2E_CREATURE_FORGE.Field.SpellSources", "Spell compendiums"), sourceChoices(spellCompendiumSources), selectedSpellSources, localize("PF2E_CREATURE_FORGE.Editor.SpellSourceHint", "Selected spell compendiums provide the candidates for thematic spell selection."))}
                  ${sourceGroup("lootSources", localize("PF2E_CREATURE_FORGE.Field.LootSources", "Loot & item compendiums"), sourceChoices(lootCompendiumSources), selectedLootSources, localize("PF2E_CREATURE_FORGE.Editor.LootSourceHint", "Selected item compendiums are passed to Loot Forge and Item Forge without changing their world defaults."))}
                </div>
                <div class="cf-source-actions">
                  <button type="button" data-cf-action="refresh-sources" ${disabled}><i class="fa-solid fa-arrows-rotate"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.RefreshSources", "Rescan sources"))}</button>
                  <span class="cf-muted">${escapeHtml(localize("PF2E_CREATURE_FORGE.Editor.CoreAndExtensionsHint", "Core categories/subtypes and loose API-registered extension content remain available; ability, aura, affliction, and spell sources can be controlled independently."))}</span>
                </div>
              </section>
            </div>` : ""}
        </div>
        ${subeditorWorkspace}
        ${(canGenerate || canCreateActor) ? `
          <footer class="cf-editor-footer" data-cf-editor-footer>
            <div class="cf-footer-state ${validationState}">
              <i class="fa-solid ${validationState === "valid" ? "fa-circle-check" : "fa-triangle-exclamation"}"></i>
              <span>${escapeHtml(validationState === "valid"
                ? localize("PF2E_CREATURE_FORGE.Editor.Valid", "Blueprint valid")
                : localize("PF2E_CREATURE_FORGE.Editor.Invalid", "Check validation warnings"))}</span>
            </div>
            <div class="cf-actions cf-footer-actions">
              ${canGenerate ? `<button type="button" data-cf-action="generate"><i class="fa-solid fa-hammer"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.Generate", "Generate"))}</button>` : ""}
              ${canGenerate ? `<button type="button" data-cf-action="reroll-all"><i class="fa-solid fa-dice"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.Reroll", "Reroll"))}</button>` : ""}
              ${canCreateActor ? `<button type="button" class="cf-primary-action" data-cf-action="create-actor"><i class="fa-solid fa-user-plus"></i> ${escapeHtml(localize("PF2E_CREATURE_FORGE.Action.CreateActor", "Create actor"))}</button>` : ""}
            </div>
          </footer>` : ""}
      </section>`;

    this.root = this.container.querySelector("[data-cf-editor]");
    if (canCreateActor && globalThis.game?.user?.isGM && blueprint) this.artwork.mount(this.root?.querySelector("[data-cf-art]"), blueprint.identity);
    this.scrollElement = this.root?.querySelector("[data-cf-editor-scroll]") ?? null;
    if (this.scrollElement) this.scrollElement.scrollTop = previousScrollTop;
    const conceptPanel = this.root?.querySelector("[data-cf-concept-scroll]");
    const generatedPanel = this.root?.querySelector("[data-cf-generated-scroll]");
    if (conceptPanel) conceptPanel.scrollTop = this.panelScrollPositions.concept;
    if (generatedPanel) generatedPanel.scrollTop = this.panelScrollPositions.generated;
    const sourcesPanel = this.root?.querySelector(".cf-sources-panel");
    if (sourcesPanel) sourcesPanel.scrollTop = this.panelScrollPositions.sources;
    for (const list of this.root?.querySelectorAll("[data-cf-source-list]") ?? []) {
      list.scrollTop = this.sourceListScrollPositions[list.dataset.cfSourceList] ?? 0;
    }
    if (focusedSource) {
      const group = [...(this.root?.querySelectorAll("[data-cf-source-group]") ?? [])]
        .find((entry) => entry.dataset.cfSourceGroup === focusedSource.group);
      const focusTarget = [...(group?.querySelectorAll("input, button") ?? [])]
        .find((entry) => focusedSource.action
          ? entry.dataset.cfAction === focusedSource.action
          : entry.name === focusedSource.name && entry.value === focusedSource.value);
      focusTarget?.focus?.({ preventScroll: true });
    }
    this.boundHandler = this.#handleEvent.bind(this);
    this.root?.addEventListener("change", this.boundHandler);
    this.root?.addEventListener("input", this.boundHandler);
    this.root?.addEventListener("click", this.boundHandler);
    if (this.activeEffectId) queueMicrotask(() => this.#mountActiveEffectEditor());
    if (this.activeAuraId) queueMicrotask(() => this.#mountActiveAuraEditor());
    if (this.activeAfflictionId) queueMicrotask(() => this.#mountActiveAfflictionEditor());
  }
}

export function createCreatureEditorUiApi({ apiProvider }) {
  return {
    contractVersion: EmbeddedCreatureEditor.CONTRACT_VERSION,
    modes: Object.freeze(["create", "edit", "view"]),
    layouts: Object.freeze(["full", "compact"]),
    tabs: Object.freeze(["creature", "sources"]),
    createSession: (options = {}) => new CreatureEditorSession({ api: apiProvider(), ...options }),
    create: (options = {}) => new EmbeddedCreatureEditor({ api: apiProvider(), ...options })
  };
}
