import { MODULE_ID, SETTINGS } from "./constants.js";

export function registerSettings() {
  game.settings.register(MODULE_ID, "artwork", {
    scope: "world", config: false, type: Object, default: {}
  });
  game.settings.register(MODULE_ID, SETTINGS.WINDOW_STATE, {
    scope: "client",
    config: false,
    type: Object,
    default: {}
  });

  game.settings.register(MODULE_ID, SETTINGS.SOURCE_DEFAULTS, {
    scope: "world",
    config: false,
    type: Object,
    default: {
      explicitSelection: false,
      categories: [],
      subtypes: [],
      abilities: [],
      auras: [],
      afflictions: [],
      spells: [],
      loot: []
    }
  });
}
