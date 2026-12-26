/* No packages. Run with node verify.cjs. Generate all inputs here. */
'use strict'
const assert = require('node:assert/strict')
const {envelope,payday}=require('./model.js')
function* permutations(a) {
  if (a.length===0) { yield []; return }
  for (let i=0; i<a.length; i++) {
    const rest=a.slice(0,i).concat(a.slice(i+1))
    for (const p of permutations(rest)) yield [a[i], ...p]
  }
}
// Filter all 4! orders directly. Neither sort by sign nor group events.
function oracle(start, rows) {
  let min=Infinity,max=-Infinity,count=0
  for (const p of permutations(rows)) {
    if (p.some((e,i)=>i>0 && p[i-1].slot>e.slot)) continue
    let b=start, bottom=start
    for (const e of p) { b+=e.cents; bottom=Math.min(b,bottom) }
    min=Math.min(min,bottom); max=Math.max(max,bottom); count++
  }
  assert.ok(count>0)
  return {min,max,count}
}
const summary={ledgers:0,legalOrders:0,inevitable:0,possible:0,none:0,
  closeOnlyAlerts:0,missedInevitable:0,missedPossible:0,falseAlarms:0,hourlyAlerts:0,hourlyMisses:0,zeroWorst:0,zeroBestWhenPossible:0,extremaMismatches:0}
const patterns=[[-160,260,-55,-15],[-120,120,-25,25],[-50,-30,10,-30],[-1,1,-1,1],[30,80,20,10],[-30,-80,-20,-10]]
for (const amounts of patterns) for (const opening of [0,1,25,55,100,120,160,220]) {
  for (let code=0;code<81;code++) {
    const rows=amounts.map((v,i)=>({label:'T'+i,cents:v*100,slot:9+Math.floor(code/(3**i))%3}))
    const start=opening*100
    const ref=oracle(start,rows)
    const s=envelope(start,rows)
    const truth=ref.min>=0?'none':ref.max>=0?'possible':'inevitable'
    summary.ledgers++
    summary.legalOrders+=ref.count
    summary[truth]++
    if (s.low.floor!==ref.min || s.high.floor!==ref.max) summary.extremaMismatches++
    assert.equal(s.risk,truth)
    assert.equal(s.close,rows.reduce((b,r)=>b+r.cents,start))
    for (const witness of [s.low,s.high]){
      assert.equal(witness.close,s.close)
      assert.deepEqual(witness.steps.slice(1).map(x=>x.label).sort(),rows.map(x=>x.label))
      assert.equal(witness.steps[witness.at].balance,witness.floor)
      assert.ok(witness.steps.every((x,i,a)=>i<2||a[i-1].slot<=x.slot))
    }
    const hourlyClose=[9,10,11].some(t =>
      rows.reduce((b,e)=>e.slot<=t?b+e.cents:b,start)<0)
    if(hourlyClose) summary.hourlyAlerts++
    if(!hourlyClose && ref.min<0) summary.hourlyMisses++
    if(ref.min===0) summary.zeroWorst++
    if(ref.min<0 && ref.max===0) summary.zeroBestWhenPossible++
    assert.equal(hourlyClose,truth==='inevitable')
    const closeOnly=s.close<0
    if(closeOnly) summary.closeOnlyAlerts++
    if(!closeOnly && truth==='possible') summary.missedPossible++
    if(!closeOnly && truth==='inevitable') summary.missedInevitable++
    if(closeOnly && truth==='none') summary.falseAlarms++
    assert.equal(envelope(start+s.buffer,rows).risk,'none')
    if(s.buffer) assert.notEqual(envelope(start+s.buffer-1,rows).risk,'none')
  }
}
assert.equal(summary.extremaMismatches,0)
const one={slot:5,cents:-1,label:'A'}
assert.equal(envelope(1,[one]).risk,'none')
assert.equal(envelope(0,[]).risk,'none')
assert.equal(envelope(0,[one,{slot:5,label:'B',cents:1}]).risk,'possible')
for(const bad of [-1,Infinity,1.5,'0',1e12+1])assert.throws(()=>envelope(bad,[one]),RangeError)
for(const row of [{slot:24},{slot:-1},{cents:1.5},{cents:NaN},{label:''}])
  assert.throws(()=>envelope(5,[{...one,...row}]),RangeError)
assert.throws(()=>envelope(0,[one,one]),RangeError)
// A threshold returned for any valid ledger must itself be a valid opening.
for (const n of [2,1000]){
  const charges=Array.from({length:n},(_,i)=>({slot:i%24,label:'D'+i,cents:-1e9}))
  const cushion=envelope(0,charges).buffer
  assert.equal(cushion,n*1e9)
  assert.equal(envelope(cushion,charges).low.floor,0)
  assert.equal(envelope(cushion-1,charges).risk,'inevitable')
}
assert.throws(()=>envelope(0,Array(1001).fill(one)),RangeError)
// Independently rejoin both paths to the CSV. Replay every whole-dollar UI setting.
let uiCases=0, linkedSteps=0
for (const hour of [8,9,10]) for(let dollars=0; dollars<=300; dollars++) {
  const start=dollars*100
  const sample=payday(start,hour)
  const {low,high,close,risk}=sample.result
  const lines=sample.csv.split('\n')
  assert.equal(lines.length,5)
  for (const path of [low,high]) {
    let balance=start
    assert.deepEqual(path.steps.slice(1).map(r=>r.line).sort(),[2,3,4,5])
    for(const row of path.steps.slice(1)){
      assert.equal(lines[row.line-1],[row.slot,row.label,row.cents].join(','))
      balance+=row.cents
      assert.equal(row.balance,balance)
      linkedSteps++
    }
  }
  assert.equal(close,start+3000)
  const dip=hour>=9 && dollars<160
  assert.equal(risk,!dip?'none':hour===9?'possible':'inevitable')
  assert.equal(sample.firstDip?.line,dip?3:undefined)
  assert.equal(sample.otherBalance,dip?start+(hour===9?10000:-16000):undefined)
  uiCases++
}
assert.throws(()=>payday(0,11),RangeError)
console.log(JSON.stringify({...summary,uiCases,linkedSteps},null,2))
