import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader'],timeout:180000});
try{
const p=await b.newPage({viewport:{width:375,height:725}});
p.setDefaultTimeout(120000);
const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
await p.addInitScript(()=>{localStorage.biro1=JSON.stringify({started:true,owned:[0,4,2,33,1]})});
await p.goto('http://localhost:5173/preview',{waitUntil:'domcontentloaded'});
const snap=async name=>{await p.waitForTimeout(650);await p.screenshot({path:'/tmp/rv'+name+'.png'});console.log(name)};
const click=sel=>p.locator(sel).first().click();
await p.locator('.game-loader').waitFor({state:'detached'});
await click('.arcadeDock button:last-child');await click('.market-product-step:last-child');await snap('shop');
await p.locator('.market-product-step:last-child').evaluate(el=>{for(let i=0;i<6;i++)el.click()});
await click('.market-product-step:first-child');await snap('prev');
await click('.market-heading button');await click('.arcadeHero');await click('.picker .cta');
await snap('difficulty');
await p.locator('.difficultyCard').nth(2).click();await snap('expert');
await click('.difficultyContinue');await click('.setupArrow.next');await snap('pick');
await click('.matchSetup .market-stats-card');await snap('stats');await p.keyboard.press('Escape');
await click('.matchSetup .cta');await click('.setupArrow.next');await snap('library');
await click('.setupArrow.prev');await snap('arena');await click('.matchSetup .cta');await snap('review');
await click('.reviewing .cta');await p.locator('.match:not(.introducing) .score').waitFor();
console.log(await p.locator('.score').innerText());assert.match(await p.locator('.score').innerText(),/Max/i);assert.deepEqual(errors,[]);
}finally{await b.close()}
