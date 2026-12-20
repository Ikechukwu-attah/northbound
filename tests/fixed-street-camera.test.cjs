const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
const code=ts.transpileModule(fs.readFileSync(root+'/lib/game/fixed-street-camera.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};new Function('module','exports',code)(mod,mod.exports);
const {dragStreetLook,streetLookDirection,STREET_YAW_LIMIT,STREET_PITCH_LIMIT}=mod.exports;
test('street-level look clamps extreme dragging and preserves mobile framing',()=>{
 const initial={yaw:0,pitch:0};const desktop=dragStreetLook(initial,-10000,10000,2);
 assert.equal(desktop.yaw,STREET_YAW_LIMIT);assert.equal(desktop.pitch,-STREET_PITCH_LIMIT);
 const mobile=dragStreetLook(initial,-10000,10000,.5);
 assert.ok(mobile.yaw<desktop.yaw);
 assert.deepEqual(initial,{yaw:0,pitch:0});
 const reverse=dragStreetLook(desktop,10000,-10000,2);
 assert.equal(reverse.yaw,-STREET_YAW_LIMIT);assert.equal(reverse.pitch,STREET_PITCH_LIMIT);
});
test('look direction changes orientation only and stays normalized',()=>{
 const base=[3,-1,-7],copy=[...base],look={yaw:.2,pitch:.1};
 const rotated=streetLookDirection(base,look);
 assert.deepEqual(base,copy);assert.ok(Math.abs(Math.hypot(...rotated)-1)<1e-12);
 const neutral=streetLookDirection(base,{yaw:0,pitch:0}),expected=base.map(v=>v/Math.hypot(...base));
 neutral.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-12));
 assert.notDeepEqual(rotated,neutral);
});
test('mapped welcome is fixed, aerial navigation is removed, and only real player travel changes the follow position',()=>{
 const scene=fs.readFileSync(root+'/components/game/RealTorontoView.tsx','utf8'),walker=fs.readFileSync(root+'/components/game/GeographicWalker.tsx','utf8'),rig=fs.readFileSync(root+'/components/game/FixedStreetCamera.ts','utf8');
 assert.doesNotMatch(scene,/<OrbitControls/);
 assert.match(scene,/useFixedStreetCamera\(!welcome\)/);assert.doesNotMatch(scene,/setView\('aerial'\)|>Aerial<|position:\[600,800,600\]/);
 assert.match(rig,/if\(!lookEnabled\)return/);
 assert.doesNotMatch(rig,/camera\.position\.(?:set|copy|add|sub)/);
 assert.match(walker,/camera\.position\.copy\(motor.desired\);controls\.target\.copy\(motor.target\);controls\.update\(\)/);
 assert.match(walker,/Math\.hypot\(e\.clientX-before\.x,e\.clientY-before\.y\)>5/);assert.match(walker,/ray\.ray\.intersectPlane\(floor,hit\)/);
 assert.doesNotMatch(rig,/addEventListener\(['"]wheel/);
});

test('the route planner opens above the mapped city and street view exposes a TTC control',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const css=fs.readFileSync(path.join(__dirname,'../app/globals.css'),'utf8');
 const street=fs.readFileSync(path.join(__dirname,'../components/game/RealTorontoView.tsx'),'utf8');
 const game=fs.readFileSync(path.join(__dirname,'../components/game/Game.tsx'),'utf8');
 const modal=[...css.matchAll(/\.modal-backdrop\{[^}]*?z-index:(\d+)/g)].at(-1);
 const world=css.match(/\.real-toronto\{[^}]*?z-index:(\d+)/);
 assert.ok(Number(modal[1])>Number(world[1]));
 assert.match(street,/Explore &amp; TTC/);assert.match(game,/onOpenMap=\{\(\)=>setPanel\('map'\)\}/);
});
