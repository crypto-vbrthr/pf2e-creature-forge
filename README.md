# PF2E Creature Forge

PF2E Creature Forge is an API-first creature generation engine and embeddable editor for Foundry VTT and Pathfinder Second Edition.

## Version **1.3.0** · Creature artwork

As GM, open **Choose artwork** in the generated creature preview. Expand **World artwork sources and automation**, select Actor packs and save. Choose the underlying PF2e bestiaries, Monster Core or Draconic Codex packs for installed Paizo artwork. The picker reads prepared NPCs and does not bundle or scan premium files. Other Actor packs are supported too.

Automatic matching is enabled by default. An explicit world opt-out is preserved. Use the enlargement link in the preview or on a candidate to inspect both images without changing the selection. When enabled it checks up to 12 ranked NPCs. Name, subtype and category guide suggestions, with size and level as secondary criteria. Manual selection overrides automation until full generation or full reroll. Use **Use default image** to skip artwork for one creature. **Use world default** restores the world setting. Images are applied at actor creation and are not stored in blueprint exports.

See [Artwork setup and release checks](docs/ARTWORK.md) for German instructions, limitations and the performance test.

## Previous versions

Version **1.2.2** (stable focus-tag state hotfix) consolidates the reviewed dev.3 checkbox layout, the skill/attack prerequisite fixes from dev.2, and draggable chat effect controls from dev.1. This release fixes the source-panel scroll reset and adds independent source checkboxes with All/None controls, while preserving legacy source-selection behavior for API users. The 1.2.1 development series adds grouped focus-tag checkboxes (alongside free-form add-on tags) and ensures that selected abilities with skill checks have their needed skill modifiers. The generator now excludes explicitly melee-tagged abilities when the creature lacks a generated melee attack. Focus tags remain weighted preferences, never hard constraints. Source checkboxes, by contrast, are hard filters for library and compendium selection. Spellcasting also requires selected, accessible spell compendiums, including when spellcasting is forced. The standalone editor saves source changes as world defaults; empty selections remain empty rather than silently restoring defaults.

**1.2.2 state fix (from rc.2):** A selected focus tag is now kept in the current editor request when rerolling individual abilities/sections or refreshing loot. Scoped rerolls adopt the current request instead of reinstating the older blueprint snapshot; older public API calls without a request override behave as before.

**1.2.2-rc.1 UI hotfix:** Unchecking a focus-tag checkbox now removes its highlighted appearance immediately. Only the live checkbox state controls the chip highlight; request values and weighting were already updated and remain unchanged.


The 1.2.1 feature series retains the 1.2.0 editor and adds draggable effect buttons to shared creature abilities in chat. Click a button to apply the effect to selected targets, or drag it onto a canvas token to apply it to that token (optional Effect Forge integration required). No automatic success/critical-success evaluation is performed.

Version **1.2.0** adds independent scrolling for the concept and generated preview, section-level reroll locks, section-only rerolls and +/− numeric stat adjustments. Affliction-delivery hardening from 1.1.1 remains included. Public schemas remain Request v8, Blueprint v12 and Content v11; the Embedded Creature Editor contract is v14 and runtime-status remains v2.

The 1.0 stable baseline remains fully represented, including first-class **Mythic Creatures** based on *Pathfinder War of Immortals / Krieg der Unsterblichen*, the four mythic role templates, optional Forge Suite integrations, rerolls, spellcasting, special features, loot, and the embeddable editor.


## Part of the Forge Suite

**Creature Forge** is part of the **Forge Suite**, a growing collection of Foundry VTT modules and add-ons built for the busy Game Master. The suite is designed to reduce preparation and bookkeeping, make common GM tasks easier, and add useful tools that help make running and playing campaigns smoother and more enjoyable.

An overview of the Forge Suite, its modules, add-ons, and shared documentation is available here:

**Forge Suite:** https://github.com/crypto-vbrthr/pf2e-forge-suite


## Feedback, Bug Reports & Feature Requests

Found a bug, have an idea for an improvement, or would like to suggest a new feature?

Feedback is always welcome. Please feel free to open a new **GitHub Issue** at any time, whether you want to report a problem, suggest a quality-of-life improvement, propose a new feature, or share an idea for how the module could be made more useful.

When reporting a bug, please include as much relevant information as possible, such as the Foundry VTT version, PF2e system version, module version, steps to reproduce the issue, and any console errors or screenshots that may help identify the problem.

Suggestions and feature requests are equally welcome. Even small ideas can lead to useful improvements.

**Open an issue here:** https://github.com/crypto-vbrthr/pf2e-creature-forge/issues


## What 1.2.0 adds

**Hotfix:** Foundry 14 attempted to expand dotted Blueprint lock keys during NPC Actor creation. They now use collision-free identifiers inside the saved Blueprint, so locking Defenses and rerolling or locking Immunities/Resistances/Weaknesses no longer breaks Actor creation. Existing preview lock state from earlier RCs is migrated automatically.

This release also fixes a lock coupling bug: locking numeric **Defenses** (AC/HP/Perception/saves) no longer disables or prevents rerolling the separate **Immunities, Resistances & Weaknesses** block. HP compensation stays consistent without modifying locked HP totals.

- Concept and generated results now scroll independently in full and compact layouts, and both scroll positions survive a UI rerender.
- Each generated section has a lock and an independent reroll button. In particular, numeric Defenses and Defensive Affinities have truly separate locks. Locked sections survive **Reroll all**, including when the concept changes. **Generate** intentionally creates a new blueprint without old locks.
- Numeric generated attributes, AC, HP, perception, saves, skills, strike modifiers and spell attack/DC have direct ±1 controls. These adjust the actual blueprint values used when creating the NPC; they do not automatically recalculate other statistics.
- Existing individual ability/spell/loot locks remain supported. The lock state travels with the blueprint (no new public schema).

## What 1.1.1 fixes

- Affliction delivery now requires an actual concept match when a delivery profile declares preferred host traits, tags, damage types, or attack names.
- Passive abilities can no longer be selected for `on-use` affliction delivery.
- Host types without matching concept hints are skipped instead of receiving unrelated afflictions as a fallback.
- If no compatible carrier exists, the affliction safely falls back to manual application.
- Added regression coverage for unrelated curse hosts, passive `on-use` hosts, and non-matching attack preferences.

## What 1.1.0 adds

- All 50 Core ability descriptions have explicit German and English PF2e-style rules text.
- Core abilities with saving throws materialize their ranked creature DC into both structured mechanics and interactive GM chat controls.
- Core movement/skill actions expose native PF2e inline actions where appropriate.
- **Pounce / Anspringen** is a clear 1-action movement-plus-Strike activity with hidden-state handling; **Pack Hunter / Rudeljäger** has a concrete 1d4 damage condition.
- Dynamic signature powers with saving throws participate in the same interactive system.
- Public data contracts remain Request schema v8, Blueprint schema v12, Content schema v11, Embedded Creature Editor contract v13, runtime-status schema v2.

## What 0.8.0 adds

- War of Immortals mythic monster progression at levels 1, 4, 7, 10, 13, 17, 20, and 23+.
- Four role templates: **Mythic Ambusher, Mythic Brute, Mythic Caster, Mythic Striker** with their official statistic adjustments, restrictions, and signature mythic abilities.
- Automatic mapping from existing Creature Forge roles, with explicit override in the editor/API.
- Mythic Caster forces spellcasting in the effective generation pass and applies high/extreme spell DC/attack plus extreme tradition skill.
- Compiled NPCs carry the `mythic` trait and `system.resources.mythicPoints` 3/3 resource.
- Mythic powers/role abilities compile to PF2E Action items with Creature Forge provenance and mythic point-cost metadata.
- Request schema v8, Blueprint schema v11, content schema v10, Embedded Creature Editor contract v13; introduced in API/module version 0.8.0.
- The 0.8.0 release passed 177 automated tests. A full 1,872-case mythic level/category/role audit produced zero invalid Blueprints or role-template restriction violations.

## What 0.7.4 hardens

- Single-ability rerolls now reserve spellcasting power as part of the shared creature power budget, matching whole-section rerolls and initial generation.
- Future preserved/locked abilities now reserve both content IDs and unique families, so rerolling an earlier slot cannot duplicate a later locked ability.
- Removed the permissive ability fallback that could silently bypass exclusion and unique-family constraints when the strict candidate set was empty.
- Reviewed the current optional Forge integration surfaces against Affliction Forge 0.1.63, Aura Forge 1.0.0-rc.3, Critical/Effect Forge 1.0.1-rc.4, Item Forge 0.0.37-rc.1, and Loot Forge 0.3.5. No API drift requiring a Creature Forge adapter change was found.
- Request schema remains v7, Blueprint/content schemas remain v10, Embedded Creature Editor contract remains v12; API/module version 0.7.4.
- 171 automated tests pass. The full review additionally generated all 3,744 level/role/category combinations for levels -1 through 24 with zero invalid Blueprints, then ran 3,994 representative scoped rerolls and 269 signature-slot rerolls with zero invalid Blueprints, shared-budget overruns, or duplicate unique families.


## What 0.7.3 hardens

- Effect refreshes preserve verified Affliction-delivery markup on abilities that participate in both runtimes.
- `area` Effect targets resolve all selected Foundry targets.
- Blueprint validation rejects area/template/save/target mechanics that Creature Forge cannot execute safely.
- Actor runtime status reports `ready | degraded | failed | skipped` per subsystem and lifts nested per-resource warnings into consolidated diagnostics.
- `strictRuntime` remains error-oriented: warnings make a subsystem degraded but do not by themselves reject an already-created Actor.
- Release metadata now references the matching 0.7.3 download asset.
- Request schema v7, Blueprint/content schemas v10, Embedded Creature Editor contract v12; API/module version 0.7.3.
- 169 automated tests pass; the 0.7.3 review additionally audited 1,008 core generation combinations and 63 signature-interaction rerolls without invalid Blueprints.

## What 0.7.2 adds

- New core subtypes for **Troll, Vampire, Hydra, and Phoenix**.
- **Troll Regeneration** with a level-scaled Effect Forge regeneration definition that is deactivated by acid or fire.
- **Vampiric Drain** with linked drained 1 and level-scaled temporary-Hit-Point effects.
- **Hydra Heads** with structured, level-scaled head and reaction counts.
- **Phoenix Rebirth** with structured rebirth metadata, level-scaled fire burst, basic Reflex save data, and an inline burst template. Resurrection itself remains GM-adjudicated.
- **Elemental Retaliation** that derives its damage type from the creature's elemental affinity and supplies a matching emanation effect/template.
- Signature resolution now honors per-family priority and probability, so a Phoenix signature outranks a generic elemental signature when both match.
- Native PF2E `@Template[...]` links remain available for all abilities with explicit area geometry, including Dragon Breath.
- GM Core limited-use area-damage scaling from level -1 through 24 for the breath weapon.
- Auto power budgets gain a signature allowance only when a signature power is actually selected; manually configured budgets remain exact.
- Expanded category content for dragons, undead, constructs, elementals, plants/fungi, oozes, fiends/celestials/monitors, aberrations, and giants.
- Signature mechanics are visible in the embedded editor and compiled PF2E action description.
- Public helpers under `api.abilities.signature` for breath/elemental affinity profiles, limited-area scaling, and signature planning.
- Request schema v7, Blueprint/content schemas v10, Embedded Creature Editor contract v12; API/module version 0.7.2.
- 165 automated tests pass.


## What 0.6.5 fixes

- Deferred loot controls no longer inject markup into the PF2e NPC sheet form.
- The **Beute / Loot** header control opens a standalone non-modal DialogV2 with salvage/hoard status and create/open actions.
- PF2e NPC sheet tabs, grid columns, scrolling, and normal actor content remain entirely owned by PF2e.

- Deferred treasure is normalized to PF2e 8.4's strict `TreasureSystemData` before persistence, including legacy `stackGroup` removal and integer coin prices.
- PF2e 8.4 NPC sheets are still ApplicationV1; the deferred-loot UI now registers the legacy ActorSheet header/render hooks in addition to Foundry v14 generic hooks, so the explicit **Beute/Loot** button actually appears.
- Deferred loot persistence uses Foundry/PF2e directly instead of Loot Forge 0.3.x's legacy item writer, while Loot Forge remains the content generator.
- Request schema v7, Blueprint/content schemas v9, Embedded Creature Editor contract v12; API/module version 0.6.5.
- 146 automated tests pass.

## What 0.6.2 refines

- A GM-only **Creature Forge: Loot** panel on generated PF2E NPC sheets whenever deferred salvage or hoard loot exists.
- Visible per-channel item counts and GP-value summaries.
- Buttons to create **salvage only**, **hoard only**, or **combined loot** when appropriate.
- Materialization provenance on the source NPC, allowing the existing Loot Actor to be reopened and avoiding accidental duplicate creation.
- Recovery controls if the previously created Loot Actor was deleted.
- Deferred materialization remains explicit: Creature Forge never creates the extra Loot Actor just because the NPC itself was created.
- Runtime sheet injection uses Foundry's generic ApplicationV2 render hook with a V1 compatibility fallback rather than patching PF2E sheet classes.
- Request schema v7, Blueprint/content schemas v9, Embedded Creature Editor contract v12; API/module version 0.6.2.
- 142 automated tests pass.

## What 0.6.0 adds

- Four independent loot channels: **carried equipment**, **signature item**, **body salvage**, and **hoard/environment loot**.
- `auto | none | required` policy at both the overall loot level and per channel. Automatic selection is category/role/level sensitive and can legitimately produce no loot.
- Loot Forge generates carried equipment and hoard treasure; Item Forge is preferred for a signature item with Loot Forge fallback. Body salvage is generated locally from creature category/level.
- Carried equipment/signature items are materialized on the generated NPC. Salvage and hoard remain deferred and can be turned into a separate Loot Actor through the public runtime/API.
- Dedicated Item-compendium selection in the Sources tab. Embedded editors keep this selection request-local unless the host explicitly persists source defaults.
- Seeded loot-channel planning, whole-loot and per-channel rerolls, plus per-channel locks. Provider-generated item payloads keep the provider's own random policy.
- `api.createActor()` automatically enriches a synchronous/unresolved loot plan before Actor compilation, so API callers do not have to remember a separate loot-generation step.
- Signature generation fails soft: Item Forge errors/empty results fall back to Loot Forge when possible and retain diagnostics.
- Actor refresh removes only Creature Forge-owned carried loot and preserves unrelated manually added inventory.
- Embedded Creature Editor contract v12; request schema v7; Blueprint/content schemas v9; API/module version 0.6.0.
- 140 automated tests pass.

## What 0.5.2 changes

- `api.createActor()` isolates optional Effect, Aura/Affliction, and spell runtime failures after the PF2E Actor exists, records diagnostics, and continues the remaining runtime steps.
- Generated Actors receive a consolidated Creature Forge runtime status flag when possible; callers can opt into fail-fast behavior with `{ strictRuntime: true }`.
- Spell materialization is idempotent and preserves manually added spells while replacing only Creature Forge-owned generated spells.
- Missing or failing spell source UUIDs are isolated per spell and cannot create ghost prepared-slot references.
- Actor-local Auras from external libraries carry Creature Forge ownership provenance so refresh/cleanup removes the correct generated instance without touching unrelated Auras.
- Affliction reference cleanup tolerates individual broken host Items, and generated host-description blocks are now marker-based and idempotent with migration cleanup for legacy wrappers.
- Blueprint validation now rejects malformed/duplicate runtime identities earlier and warns when a hosted Affliction references a carrier that is no longer present.
- The Creature Editor warns when Actor creation succeeds but an optional runtime integration only partially initialized.
- Review coverage now includes a permanent boundary matrix over all core roles/categories at levels -1, 10, and 24; an additional one-off 1,008-combination audit also completed without invalid Blueprints.
- Embedded Creature Editor contract remains v11; request schema remains v6; Blueprint/content schemas remain v8; API/module version is 0.5.2.
- 132 automated tests pass.

## What 0.5.1 changed

- Explicitly required Auras and Afflictions may exceed an exhausted shared special-feature budget, matching required spellcasting semantics.
- Required over-budget content emits an explicit diagnostic instead of disappearing.
- Automatic Aura/Affliction selection remains budget-constrained.
- `REQUIRED_*_UNAVAILABLE` means no concept/source-compatible candidate exists, rather than merely too little remaining budget.

## What 0.5.0 provided

- Optional, seeded, concept-sensitive spellcasting with `auto | none | required` modes.
- Innate, prepared, and spontaneous creature spellcasting. Focus spells and rituals are deliberately deferred.
- GM Core spell DC and spell-attack bands from level -1 through 24, plus automatic highest spell rank by creature level.
- Thematic weighted selection from chosen Item spell compendiums using category, subtype, role, tradition, traits, and explicit theme hints.
- Source-local spell indexing; the Sources tab has a dedicated spell-compendium selector and embedded hosts keep their own source selection.
- Focused, standard, and broad spell repertoires with spellcasting participating in the same shared creature power budget as Auras, Afflictions, and abilities.
- Whole-spellcasting and individual-spell locks/rerolls.
- PF2E Actor materialization for spellcasting entries plus linked spell Items, prepared slots, spontaneous rank pools, innate daily uses, and at-will cantrips.
- External modules can register `spellProfile` content to bias tradition/theme selection without replacing the engine.
- Embedded Creature Editor contract v11; request schema v6; Blueprint/content schemas v8.

## What 0.4.3 provided

- Localized generated host descriptions such as **Überträgt Leiden** instead of `Transmits affliction`.
- Localized delivery metadata such as **Bei verursachtem Schaden · Automatisch** instead of `on-damage · automatic`.
- Localized Affliction action delivery labels such as **Übertragung**.
- Regenerated the embedded DE/EN fallback catalog from the shipped language files so every package-owned key is available even when Foundry returns raw localization IDs.
- Added a regression test that verifies every shipped language key exists in the embedded fallback catalog.
- No schema or Embedded Editor contract change; this is a localization-only hardening release.
- 107 automated tests pass, including direct German runtime-description regression coverage.

## What 0.4.2 provided

- Real Affliction Forge provider/world libraries appear as selectable Creature Forge Affliction sources.
- Implicit generic Item-compendium libraries remain opt-in so Creature Forge does not scan every Item pack by default.
- Unmodified library afflictions keep their canonical Affliction Forge template UUID and published level/DC.
- Editing a bridged affliction detaches it into a creature-local definition so the source library entry is never mutated.
- Poison/disease/curse semantics, traits, level windows, categories/subtypes, and delivery preferences feed weighted selection.
- Hosted delivery resolves the generated PF2E attack/ability, writes the native Affliction Forge reference, then reads it back to verify persistence.
- Verified bindings are shown as linked; failures visibly fall back to manual application instead of silently pretending the host is wired.
- Unchanged library content uses Affliction Forge `engine.applyTemplate()`; generated/edited definitions use `engine.applyDefinition()`.
- Existing optional Aura/Affliction generation, shared power budget, seeded rerolls, Embedded Aura/Affliction/Effect editors, and external Creature Forge libraries remain available.
- Embedded Creature Editor contract v10, Blueprint/content schema v7, request schema v5.

## Public API

After `ready`:

```js
const api = game.modules.get("pf2e-creature-forge")?.api;
```

The module also fires:

```js
Hooks.on("pf2eCreatureForgeReady", (api) => {});
Hooks.on("pf2eCreatureForgeContentReady", (registrySnapshot) => {});
```

### Generate a creature

```js
const blueprint = api.generate({
  identity: {
    name: "Ash Guardian",
    level: 8,
    role: "soldier",
    category: "construct",
    subtypes: ["fire"],
    size: "lg"
  },
  attributes: {
    str: "role",
    dex: "role",
    con: "role",
    int: "role",
    wis: "role",
    cha: "role"
  },
  offense: {
    attack: "role",
    damage: "role",
    kind: "melee",
    damageType: "auto"
  },
  skills: {
    count: "role",
    primaryRank: "role",
    preferred: ["athletics"]
  },
  movement: {
    land: "role",
    climb: "auto",
    swim: "auto",
    fly: "auto",
    burrow: "auto"
  },
  senses: {
    lowLightVision: "auto",
    darkvision: "auto",
    scent: "auto",
    scentRange: 30
  },
  options: {
    attackCount: 2
  },
  generation: {
    seed: "example-seed"
  }
});
```

The same request and seed reproduce deterministic generated values.

### Effect materialization and manual runtime

`api.createActor()` materializes referenced persistent Effect Forge definitions after the NPC exists, then rewrites the generated ability Items with UUID references and manual apply controls. This can be disabled for specialized hosts with `materializeEffects: false`.

```js
const { actor, runtime } = await api.createActor(blueprint);

await api.runtime.applyEffect({
  actor,
  abilityId: "ability-1",
  effectRef: "pf2e-creature-forge.effect.frightened-1"
});

await api.runtime.refreshActorEffects(actor);
await api.runtime.cleanupActorEffects(actor);
```

Targeted effects use the current Foundry target selection. `target: "self"` effects apply to the creature itself. Persistent materialized reference Items are world Items kept in the dedicated **PF2E Creature Forge – Runtime Effects** folder; instant-only effects remain directly executable but do not need a persistent reference Item.

### Two-strike profile

With `attackCount: 2`, Creature Forge creates an accuracy/damage tradeoff. For example, a Soldier may receive:

```text
Accurate strike  -> higher attack bonus, lower damage band
Heavy strike     -> lower attack bonus, higher damage band
```

The exact values are resolved from the creature's level and the GM Core attack tables.

### Reroll

```js
api.reroll(blueprint, { scope: "all" });
api.reroll(blueprint, { scope: "statistics.hp" });
api.reroll(blueprint, { scope: "defenses" });
api.reroll(blueprint, { scope: "statistics.abilities" });
api.reroll(blueprint, { scope: "statistics.skills" });
api.reroll(blueprint, { scope: "statistics.movement" });
api.reroll(blueprint, { scope: "statistics.senses" });
api.reroll(blueprint, { scope: "combat.attacks" });
```

Attack entries with `locked: true` survive an attack-scope reroll.

### Ability generation and Effect Forge

```js
const blueprint = api.generate({
  identity: { level: 8, role: "skirmisher", category: "undead", subtypes: ["ghost"] },
  abilities: { mode: "auto", count: 3, complexity: "standard", focus: ["fear", "movement"] },
  generation: { seed: "haunting-17" }
});

api.reroll(blueprint, { scope: "abilities" });
api.reroll(blueprint, { scope: "ability:ability-2" });

const effect = blueprint.resources.effects[0]?.definition;
if (effect && api.effects.available) {
  api.effects.validate(effect);
  api.effects.analyze(effect, { level: blueprint.identity.level });
}
```

Abilities may reference one or more neutral `resources.effects` entries. The Embedded Creature Editor opens Critical Forge's public Embedded Effect Editor for those definitions when the integration is active.

### Compile or create a PF2E NPC

```js
const { actorSource, integrationPlan } = api.compile(blueprint);
const { actor } = await api.createActor(blueprint, { renderSheet: true });
```

Creature Forge compiles generated abilities as action items. Referenced Effect Forge definitions remain neutral resources in the Blueprint so they can be edited, validated, compiled, or applied by the Effect Engine without being incorrectly attached to the creature as self-effects.

## Compendium category/subtype discovery

NPC compendiums can be selected independently as category and subtype sources. Core/registered extension content is always available; discovered compendium content is request-scoped.

```js
const request = api.createRequest({
  sources: {
    categories: ["pf2e.some-bestiary"],
    subtypes: ["pf2e.some-bestiary", "my-module.campaign-creatures"]
  }
});

// Async generation prepares/scans the selected packs first.
const blueprint = await api.generateAsync(request);

// Or prepare once, then use the synchronous generator repeatedly.
await api.sources.ensure(request.sources);
const another = api.generate(request);
```

Useful source API calls:

```js
api.sources.listCompendiums({ documentName: "Actor" });
await api.sources.discover("pf2e.some-bestiary");
await api.sources.ensure(request.sources);
api.sources.listContent("category", { selectedSources: request.sources.categories });
api.sources.listContent("subtype", { selectedSources: request.sources.subtypes });
api.sources.getStatus();
```

## External content bundles

```js
Hooks.once("pf2eCreatureForgeReady", (api) => {
  api.content.registerBundle({
    id: "my-module.deep-horrors",
    moduleId: "my-module",
    version: "1.0.0",
    content: {
      subtypes: [],
      abilities: [],
      auras: [],
      afflictions: [],
      effects: [],
      poisons: [],
      nameTemplates: [],
      spellProfiles: [],
      spellPackages: [],
      lootProfiles: []
    }
  });
});
```

## Embedded Creature Editor

The actual editor is not tied to the Creature Forge window. The standalone ApplicationV2 shell mounts the same public editor surface that Encounter Forge or another module can mount later.

```js
const editor = api.ui.creatureEditor.create({
  mode: "edit",
  layout: "compact",
  request: existingRequest,
  capabilities: {
    generation: true,
    actorCreation: false,
    sourceSelection: true,
    persistSourceSelection: false,
    effectEditing: true,
    auraEditing: true,
    afflictionEditing: true
  },
  onChange: ({ blueprint, request, validation }) => {
    // Host owns persistence.
  }
});

await editor.mount(containerElement, {
  minHeight: 620
});
```

The embedded editor owns its editor DOM, state, internal scrolling, validation state, Creature/Sources sub-tabs, and action footer. The host owns its surrounding window, higher-level navigation, persistence policy, and lifecycle. Primary actions live in the editor footer, so they remain visible while the form and preview scroll independently above it.

```js
editor.element;      // embedded editor root
editor.value;        // CreatureBlueprint snapshot
editor.request;      // CreatureGenerationRequest snapshot
editor.validate();
editor.unmount();
editor.destroy();
```

`api.ui.creatureEditor.contractVersion` is **12**. Supported modes are `create`, `edit`, and `view`; supported layouts are `full` and `compact`. The public editor exposes the `creature` and `sources` tabs when source selection is enabled, and hosts can switch tabs with `editor.setActiveTab(...)`.

## Integrations

Creature Forge discovers these optional APIs without taking ownership of their engines:

- PF2E Critical Forge / Effect Forge
- PF2E Aura Forge
- PF2E Affliction Forge
- PF2E Item Forge
- PF2E Loot Forge

```js
api.integrations.getStatus();
```

## Current boundaries

0.6.2 owns the core numeric statistics, category/subtype defensive affinities, source-filtered discovery, skill/movement/sense generation, localized strikes, weighted ability selection, Effect Forge composition/editing/runtime, optional Aura/Affliction selection and verified delivery, thematic PF2E spellcasting, plus concept-sensitive loot orchestration across Loot Forge and Item Forge. Automatic combat-workflow trigger execution, focus-spell generation, advanced hand-curated spell packages, embedded Loot Forge hand-editing, and strong weapon-to-strike binding remain later milestones.

See `docs/ROADMAP.md`.

### Interactive ability actions (1.1.0)
Ability providers can attach declarative `interactions` to an ability. Creature Forge renders these as native PF2e inline automation where appropriate (`@Check`, `@Damage`, `[[/act ...]]`, or GM rolls), or as a GM chat-request button for target-facing saves. Every generated ability can also be sent to chat as a compact card, where chat-mode requests become normal PF2e inline links.

This keeps add-ons data-driven: they declare the roll or action, while Creature Forge owns Foundry/PF2e presentation and chat handling.
