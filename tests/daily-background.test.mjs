import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyBackground,paintDailyBackground,paintShareBackground,isLocalPreviewOrigin} from '../public/daily-background.js';

test('score drives dark, light and sunny backgrounds at the intended boundaries',()=>{
 for(const n of [0,20,39,40,55])assert.equal(dailyBackground(n).dark,true,`${n} should use light foreground`);
 for(const n of [56,59,60,74,75,89,90,100])assert.equal(dailyBackground(n).dark,false,`${n} should use dark foreground`);
 assert.equal(dailyBackground(74).sunny,false);assert.equal(dailyBackground(75).sunny,true);
 assert.notDeepEqual(dailyBackground(89).colors,dailyBackground(90).colors);
 assert.deepEqual(dailyBackground(-10),dailyBackground(0));assert.deepEqual(dailyBackground(110),dailyBackground(100));
});
test('shared image paints the base and every current ambient field',()=>{
 const calls=[];const ctx={fillRect(...x){calls.push(['fillRect',...x])},save(){calls.push(['save'])},restore(){calls.push(['restore'])},translate(...x){calls.push(['translate',...x])},scale(...x){calls.push(['scale',...x])},createRadialGradient(){return {addColorStop(...x){calls.push(['stop',...x])}}}};
 paintDailyBackground(ctx,400,800,{base:'#101a32',orbs:[{x:.5,y:.25,width:.8,height:.6,color:'rgb(39, 59, 107)',opacity:.7}],sunny:true});
 assert.deepEqual(calls.find(x=>x[0]==='translate'),['translate',200,200]);
 assert.equal(calls.filter(x=>x[0]==='fillRect').length,3);
 assert.ok(calls.some(x=>x[0]==='stop'&&x[2]==='rgb(39, 59, 107)'));
});

test('development controls are available only on loopback HTTP origins',()=>{
 for(const host of ['localhost','127.0.0.1','[::1]'])assert.equal(isLocalPreviewOrigin(host,'http:'),true);
 for(const host of ['commute-weather.onrender.com','localhost.example.com','127.0.0.1.example.com'])assert.equal(isLocalPreviewOrigin(host,'https:'),false);
 assert.equal(isLocalPreviewOrigin('localhost','file:'),false);
});

test('shared background uses a pale score-based gradient without dark shading',()=>{
 const stops=[];const calls=[];const ctx={createLinearGradient(){return {addColorStop(pos,color){stops.push([pos,color])}}},fillRect(...args){calls.push(args)}};
 paintShareBackground(ctx,400,800,20);
 assert.equal(stops.length,2);assert.deepEqual(calls,[[0,0,400,800]]);
 for(const [,hex] of stops)for(const offset of [1,3,5])assert.ok(parseInt(hex.slice(offset,offset+2),16)>175);
});
