import { ArtworkPicker } from "../scripts/ui/artwork.js";
import { rank } from "../scripts/core/artwork.js";
import { performance } from "node:perf_hooks";

let indexes = 0, reads = 0;
const packs = Array.from({length:5}, (_,i) => ({
  collection:"pf2e.pathfinder-bestiary-"+i, documentName:"Actor",
  async getIndex() {
    indexes++;
    return Array.from({length:2000}, (_,j) => ({
      name:"Monster "+i+" "+j, type:"npc", _id:String(j),
      system:{traits:{value:[j%10 ? "animal":"dragon"],size:{value:"med"}},details:{level:{value:j%21}}}
    }));
  },
  async getDocument(id) {
    reads++;
    return {img:id+".webp",prototypeToken:{texture:{src:id+"-token.webp"}}};
  }
}));
globalThis.game={user:{isGM:true},packs,settings:{get:()=>({auto:true})}};
const picker = new ArtworkPicker();
const start=performance.now();
const {rows}=await picker.load(packs);
const init=performance.now()-start;
const identity={name:"Test Dragon",category:"dragon",traits:["dragon"],size:"med",level:10};
async function median(run) {
  const values=[];
  for(let i=0;i<35;i++){
    const t=performance.now();
    await run();
    if(i>=5) values.push(performance.now()-t);
  }
  return +values.sort((a,b)=>a-b)[15].toFixed(2);
}
const auto=await median(async()=>{picker.reset();await picker.prepare(identity);});
const manual=await median(()=>rank(rows,identity,"monster 3"));
console.log({rows:rows.length,indexes,reads,indexMs:+init.toFixed(2),autoMs:auto,searchMs:manual});
