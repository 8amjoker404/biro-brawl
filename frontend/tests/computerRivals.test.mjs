import test from "node:test";
import assert from "node:assert/strict";
import { computerSetup } from "../src/game/computerRivals.js";
import { start, levels } from "../src/game/competition.js";
import { matchInfo } from "../src/game/matchInfo.js";

test("Each computer rival uses a different pen and the HUD matches the selection", () => {
  const ids = new Set();
  for (let level=0;level<levels.length;level++) {
    const {options,preview,label} = computerSetup(0,level,[0]);
    const state = start({mode:0,level,kit:[0],...options});
    const info = matchInfo(state,{d:{name:"Guest"},computer:options.computer});
    assert.equal(info.rival.name,label);
    assert.equal(state.pieces[1].id,preview);
    assert.equal(state.foe,preview);
    assert.notEqual(computerSetup(0,level,[preview]).preview,preview);
    ids.add(preview);
  }
  assert.equal(ids.size,levels.length);
});

test("Squad duplicates are avoided and special modes retain their own lineups", () => {
  const kit=[4,6,10];
  const {options}=computerSetup(2,0,kit);
  const state=start({mode:2,kit,...options});
  assert.equal(new Set(state.pieces.map(p=>p.id)).size,6);
  for(const mode of [4,5,6,7,9]) {
    const {options}=computerSetup(mode,1,[0]);
    const config={mode,seed:32};
    assert.deepEqual(start({...config,...options}).pieces,start(config).pieces);
  }
});
