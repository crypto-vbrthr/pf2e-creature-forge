import { MODULE_ID } from "../constants.js";
import { localize } from "../i18n.js";
import { catalogue, packs, preferences, rank, artworkResolver, suggest } from "../core/artwork.js";

const t = key => localize("PF2E_CREATURE_FORGE.Art." + key);
function add(parent, tag, text, props = {}) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  Object.assign(el, props);
  parent.append(el);
  return el;
}
const button = (parent, key, onclick) => add(parent, "button", t(key), { type: "button", onclick });

function preview(container, art) {
  for (const [key, src] of [["Portrait",art.img],["Token",art.prototypeToken.texture.src]]) {
    add(container,"img",null,{ src, alt: t(key), title: t(key) });
  }
  const label = add(container,"span",art.name);
  add(label,"small",art.label);
}

function enlargeLink(parent, art) {
  const link = add(parent,"a",t("Enlarge"),{href:"#",className:"cf-art-enlarge"});
  link.onclick = event => {
    event.preventDefault();
    event.stopPropagation();
    const dialog = add(document.body,"dialog",null,{className:"cf-art-dialog cf-art-large"});
    dialog.setAttribute("aria-label",t("Enlarge"));
    dialog.onclose = () => dialog.remove();
    const header = add(dialog,"div",null,{className:"cf-art-row"});
    const title = add(header,"div");
    add(title,"h3",art.name);
    add(title,"small",art.label);
    button(header,"Close",() => dialog.close());
    const images = add(dialog,"div",null,{className:"cf-art-images"});
    for (const [key, src] of [["Portrait",art.img],["Token",art.prototypeToken.texture.src]]) {
      const figure = add(images,"figure");
      add(figure,"figcaption",t(key));
      add(figure,"img",null,{src,alt:t(key) + " â€“ " + art.name});
    }
    dialog.showModal();
  };
}

export class ArtworkPicker {
  reset() {
    this.manual = undefined;
    this.key = null;
    this.current = null;
  }

  load(selected) {
    const key = JSON.stringify(selected.map(p => p.collection));
    if (this.sources !== key) {
      this.sources = key;
      this.resolve = artworkResolver();
      this.index = catalogue(selected);
    }
    return this.index;
  }

  prepare(identity) {
    const { selected, auto } = preferences();
    if (this.manual && !selected.some(p => p.collection === this.manual.id)) this.reset();
    if (this.manual !== undefined) return Promise.resolve(this.manual);
    if (!auto || !selected.length) return Promise.resolve(null);
    const key = JSON.stringify([identity, selected.map(p => p.collection)]);
    if (key !== this.key) {
      this.key = key;
      const index = this.load(selected);
      const resolve = this.resolve;
      this.current = index.then(({ rows }) => suggest(rows, identity, resolve));
    }
    return this.current;
  }

  async forCreation(identity) {
    await this.prepare(identity);
    // Recheck manual overrides and world settings after a potentially slow fetch.
    // Unchanged automatic selections reuse the same promise.
    return this.prepare(identity);
  }

  async mount(host, identity) {
    this.host = host;
    if (!host) return;
    const task = this.prepare(identity);
    this.task = task;
    const box = document.createElement("div");
    box.className = "cf-art-pair";
    const auto = preferences().auto && this.manual === undefined;
    if (auto) box.textContent = t("Loading");
    host.replaceChildren(box);
    button(host,"Choose",() => this.open(host,identity));
    const art = await task;
    if (this.task !== task || this.host !== host) return;
    box.replaceChildren();
    if (art) {
      preview(box,art);
      enlargeLink(box,art);
    }
    else box.textContent = t(auto ? "NoMatch" : "Default");
  }

  open(host, identity) {
    const dialog = add(document.body,"dialog",null,{className:"cf-art-dialog"});
    dialog.onclose = () => dialog.remove();
    const choose = art => {
      this.manual = art;
      dialog.close();
      this.mount(host,identity);
    };
    const header = add(dialog,"div",null,{className:"cf-art-row"});
    add(header,"h3",t("Choose"));
    button(header,"Close",() => dialog.close());
    const details = add(dialog,"details");
    add(details,"summary",t("World"));
    const config = preferences();
    details.open = !config.selected.length;
    const check = (text, checked) => {
      const label = add(details,"label");
      const input = add(label,"input",null,{type:"checkbox",checked});
      add(label,"span",text);
      return input;
    };
    const auto = check(t("Auto"),config.auto);
    add(details,"p",t("Hint"));
    const options = packs().map(p => [p.collection,check((p.title || p.collection) + " Â· " + p.collection,config.ids.includes(p.collection))]);
    const save = button(details,"Save",async () => {
      save.disabled = true;
      try {
        const ids = options.filter(([,el]) => el.checked).map(([id]) => id);
        await game.settings.set(MODULE_ID,"artwork",{ids,auto:auto.checked});
        this.sources = this.key = null;
        this.mount(host,identity);
        if (dialog.open) {
          dialog.close();
          this.open(host,identity);
        }
      } catch (error) {
        console.error(MODULE_ID,error);
        save.disabled = false;
        globalThis.ui?.notifications?.error(t("Failed"));
      }
    });
    const row = add(dialog,"div",null,{className:"cf-art-row"});
    const search = add(row,"input",null,{type:"search",placeholder:t("Search")});
    button(row,"Reset",() => choose(undefined));
    button(row,"Clear",() => choose(null));
    const status = add(dialog,"p",t("Loading"));
    const grid = add(dialog,"div",null,{className:"cf-art-grid"});
    const nav = add(dialog,"div",null,{className:"cf-art-row"});
    let page = 0, generation = 0;
    dialog.showModal();
    if (!details.open) search.focus();
    const index = this.load(config.selected);
    const resolve = this.resolve;
    index.then(({ rows, failed }) => {
      let lastQuery, results;
      const draw = async () => {
        if (!dialog.open) return;
        const ticket = ++generation;
        if (lastQuery !== search.value) {
          lastQuery = search.value;
          results = rank(rows, identity, lastQuery);
        }
        const start = page * 12;
        grid.replaceChildren();
        nav.replaceChildren();
        button(nav,"Back",() => { page--; draw(); }).disabled = page === 0;
        add(nav,"span",results.length ? (page+1) + " / " + Math.ceil(results.length/12) : "0");
        button(nav,"Next",() => { page++; draw(); }).disabled = start + 12 >= results.length;
        const warnings = failed.length ? t("Skipped") + " " + failed.join(", ") + " Â· " : "";
        status.textContent = warnings + t("Loading");
        let count = 0;
        for (const item of results.slice(start,start+12)) {
          if (ticket !== generation || !dialog.open) return;
          const art = await resolve(item);
          if (ticket !== generation || !dialog.open) return;
          if (!art) continue;
          count++;
          const itemBox = add(grid,"div",null,{className:"cf-art-option"});
          const card = add(itemBox,"button",null,{type:"button",className:"cf-art-pair",onclick:() => choose(art)});
          preview(card,art);
          enlargeLink(itemBox,art);
        }
        status.textContent = warnings + t(count ? "Order" : "Empty");
      };
      let timer;
      search.oninput = () => {
        generation++;
        clearTimeout(timer);
        timer = setTimeout(() => { page = 0; draw(); },250);
      };
      draw();
    });
  }
}
