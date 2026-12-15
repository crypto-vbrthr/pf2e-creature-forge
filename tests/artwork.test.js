import test from "node:test";
import assert from "node:assert/strict";
import { artworkResolver, catalogue, preferences, rank, artSource, suggest } from "../scripts/core/artwork.js";
import { ArtworkPicker } from "../scripts/ui/artwork.js";
import { ContentRegistry } from "../scripts/core/registry.js";
import { registerCoreContent } from "../scripts/core/core-content.js";
import { CreatureGenerator } from "../scripts/core/generator.js";
import { compileActorSource } from "../scripts/core/compiler.js";

const identity = { name:"Frostwolf", category:"animal", subtypes:["cold"], level:5, size:"med", traits:["animal","cold"] };
const actor = { img:"modules/pf2e-tokens-bestiaries/wolf.webp", prototypeToken:{
  texture:{src:"wolf-token.webp", scaleX:1.2, scaleY:1.2}, actorLink:true, width:4,
  ring:{enabled:true, subject:{texture:"wolf-ring.webp",scale:1.4}}
}};
function pack(id = "pf2e.pathfinder-bestiary") {
  return { documentName:"Actor", collection:id,
    getIndex:async () => ["Bear","Frostwolf","Ice Cat"].map((name,i) => ({
      name, _id:String(i), type:"npc", system:{traits:{value:i===2?["animal","cold"]:["animal"]}}
    })), getDocument:async () => actor };
}

test("scope uses world choices including none, GM only", () => {
  const sources=[pack(),pack("world.custom"),{...pack(),documentName:"Item"}];
  globalThis.game={user:{isGM:true},packs:sources,settings:{get:()=>({})}};
  assert.deepEqual(preferences().selected,[sources[0]]);
  game.settings.get=()=>({ids:[]});
  assert.deepEqual(preferences().selected,[]);
  game.settings.get=()=>({ids:["world.custom"]});
  assert.deepEqual(preferences().selected,[sources[1]]);
  game.user.isGM=false;
  assert.deepEqual(preferences().selected,[]);
  delete globalThis.game;
});

test("ranking prioritizes exact names, subtype and category, search includes traits",async () => {
  const { rows }=await catalogue([pack()]);
  assert.deepEqual(rank(rows,identity).map(r=>r.entry.name),["Frostwolf","Ice Cat","Bear"]);
  assert.equal(rank(rows,identity,"COLD").length,1);
  assert.equal(await suggest(rows,{name:"Banshee",category:"undead",traits:["undead"]}),null);
});

test("automatic selection reads prepared artwork and skips placeholders",async () => {
  const p=pack();
  p.getDocument=async id=>id==="1"?{img:"icons/svg/mystery-man.svg"}:actor;
  const {rows}=await catalogue([p]);
  const art=await suggest(rows,identity);
  assert.equal(art.name,"Ice Cat");
  assert.equal(art.img,actor.img);
  assert.equal(art.prototypeToken.texture.src,"wolf-token.webp");
});

test("manual choice, clear, reset and deselection take precedence",async () => {
  const p=pack();
  const settings={ids:[p.collection],auto:false};
  globalThis.game={user:{isGM:true},packs:[p],settings:{get:()=>settings}};
  const picker=new ArtworkPicker();
  assert.equal(await picker.prepare(identity),null);
  settings.auto=true;
  assert.equal((await picker.prepare(identity)).name,"Frostwolf");
  picker.manual={id:p.collection,name:"Bear"};
  assert.equal((await picker.prepare(identity)).name,"Bear");
  picker.manual=null;
  assert.equal(await picker.prepare(identity),null);
  picker.reset();
  assert.equal((await picker.prepare(identity)).name,"Frostwolf");
  picker.manual={id:p.collection,name:"Bear"};
  settings.ids=[];
  assert.equal(await picker.prepare(identity),null);
  delete globalThis.game;
});

test("actor compiler only transfers artwork and keeps generated statistics",()=>{
  const registry=new ContentRegistry();
  registerCoreContent(registry);
  const bp=new CreatureGenerator({registry}).generate({identity:{...identity,subtypes:[],role:"skirmisher"}});
  const plain=compileActorSource(bp).actorSource;
  const result=compileActorSource(bp,{artwork:actor}).actorSource;
  assert.deepEqual(result.system,plain.system);
  assert.equal(plain.prototypeToken,undefined);
  assert.equal(result.img,actor.img);
  assert.deepEqual(result.prototypeToken,{texture:actor.prototypeToken.texture,ring:actor.prototypeToken.ring});
  assert.deepEqual(artSource({img:"systems/pf2e/icons/default-icons/npc.svg"}),{});
});

test("shared cold subtype alone cannot match an animal to a dragon",async () => {
  const {rows}=await catalogue([pack()]);
  assert.equal(await suggest(rows,{...identity,name:"Frost Dragon",category:"dragon",traits:["dragon","cold"]}),null);
});

test("default selection and enlargement display the same pair without changing the choice", async t => {
  class Element {
    constructor(tag) { this.tag=tag; this.children=[]; }
    append(el) { this.children.push(el); }
    replaceChildren(...items) { this.children=items; }
    setAttribute(name,value) { this[name]=value; }
    showModal() { this.open=true; }
    close() { this.open=false; this.onclose(); }
    remove() { this.removed=true; }
  }
  globalThis.document={body:new Element("body"),createElement:tag=>new Element(tag)};
  globalThis.game={user:{isGM:true},packs:[pack()],settings:{get:()=>({})},i18n:{lang:"de"}};
  t.after(()=>{delete globalThis.game;delete globalThis.document;});
  const picker=new ArtworkPicker();
  const host=new Element("div");
  await picker.mount(host,identity);
  const link=host.children[0].children.find(el=>el.tag==="a");
  assert.equal(link.textContent,"Porträt und Token vergrößern");
  link.onclick({preventDefault(){},stopPropagation(){}});
  const dialog=document.body.children[0];
  assert.ok(dialog.open);
  assert.deepEqual(dialog.children[1].children.map(fig=>fig.children[1].src),[actor.img,actor.prototypeToken.texture.src]);
  dialog.children[0].children[1].onclick();
  assert.ok(dialog.removed);
  assert.equal(picker.manual,undefined);
  assert.equal((await picker.prepare(identity)).name,"Frostwolf");
});

test("resolver coalesces concurrent reads, evicts old pairs and retries missing images",async()=>{
  const p=pack();
  let reads=0;
  p.getDocument=async()=> ++reads===1 ? null : actor;
  const {rows}=await catalogue([p]);
  const resolve=artworkResolver(2);
  assert.equal(await resolve(rows[0]),null);
  const a=resolve(rows[0]);
  assert.equal(resolve(rows[0]),a);
  assert.equal((await a).img,actor.img);
  await resolve(rows[1]);
  await resolve(rows[2]);
  await resolve(rows[0]);
  assert.equal(reads,5);
});

test("rerolls reuse image data but source changes refresh it",async t=>{
  const first=pack(), second=pack("world.custom");
  let reads=0;
  first.getDocument=async()=>{reads++;return actor;};
  const settings={ids:[first.collection]};
  globalThis.game={user:{isGM:true},packs:[first,second],settings:{get:()=>settings}};
  t.after(()=>{delete globalThis.game;});
  const picker=new ArtworkPicker();
  await picker.prepare(identity);
  picker.reset();
  await picker.forCreation(identity);
  assert.equal(reads,1);
  settings.ids=[second.collection];
  assert.equal((await picker.prepare(identity)).id,second.collection);
  settings.ids=[first.collection];
  await picker.prepare(identity);
  assert.equal(reads,2);
});

test("choices made while the actor is loading override the pending suggestion",async t=>{
  const p=pack();
  let finish; const wait=new Promise(resolve=>{finish=resolve;});
  p.getDocument=()=>wait;
  globalThis.game={user:{isGM:true},packs:[p],settings:{get:()=>({})}};
  t.after(()=>{delete globalThis.game;});
  const picker=new ArtworkPicker();
  const creating=picker.forCreation(identity);
  picker.manual=null;
  finish(actor);
  assert.equal(await creating,null);
});

test("fast matching preserves manual list ordering for eligible candidates",async()=>{
  const {rows}=await catalogue([pack()]);
  for(const category of ["animal","dragon",undefined]) {
    const id={...identity,category};
    assert.deepEqual(rank(rows,id,"",true),rank(rows,id).filter(r=>r.match));
  }
});
