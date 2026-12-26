/* DayLow / data analysis on synthetic, integer-cent entries. No bank connections.
   AI contribution: implementation and test design by OpenAI Codex. */
'use strict'
function envelope(opening, entries) {
  if (!Number.isSafeInteger(opening) || opening < 0 || opening > 1e12)
    throw new RangeError('Opening balance must be from 0 to 1,000,000,000,000 cents.')
  if (!Array.isArray(entries) || entries.length > 1000)
    throw new RangeError('Use at most 1,000 entries.')
  const groups = new Map()
  const labels = new Set()
  for (const e of entries) {
    if (!e || !Number.isInteger(e.slot) || e.slot < 0 || e.slot > 23 ||
        !Number.isSafeInteger(e.cents) || Math.abs(e.cents) > 1e9 ||
        typeof e.label !== 'string' || !e.label.trim() || labels.has(e.label))
      throw new RangeError('Each row needs a unique name, an hour from 0 to 23 and a signed amount in cents.')
    labels.add(e.label)
    if (!groups.has(e.slot)) groups.set(e.slot, [])
    groups.get(e.slot).push(e)
  }
  const times = [...groups.keys()].sort((a,b) => a-b)
  function trace(debitsFirst) {
    let balance = opening
    const steps = [{slot:null,label:'Open',cents:0,balance}]
    let floor = opening, at = 0
    for (const hour of times) {
      const batch = groups.get(hour)
      for (const debit of [debitsFirst, !debitsFirst]) {
        for (const row of batch) {
          if ((row.cents < 0) !== debit) continue
          balance += row.cents
          if (balance < floor) { floor = balance; at = steps.length }
          steps.push({...row, balance})
        }
      }
    }
    return {floor, at, steps, close:balance}
  }
  const low = trace(true), high = trace(false)
  const risk = high.floor < 0 ? 'inevitable' : low.floor < 0 ? 'possible' : 'none'
  return {low, high, risk, close:low.close, buffer:Math.max(0,-low.floor)}
}
// A fixed, synthetic CSV. Row numbers refer to the original file, before sorting.
// No upload or free-form input. This is not a general-purpose CSV parser.
function payday(opening, payHour) {
  if (![8,9,10].includes(payHour)) throw new RangeError('Use 8, 9 or 10.')
  const csv = ['hour,label,cents', payHour+',Pay,26000', '9,Rent,-16000',
    '13,Groceries,-5500', '18,Transit,-1500'].join('\n')
  const rows = csv.split('\n').slice(1).map((line,i)=>{
    const [slot,label,cents]=line.split(',')
    return {slot:Number(slot),label,cents:Number(cents),line:i+2}
  })
  const result=envelope(opening,rows)
  const firstDip=result.low.steps.find(e=>e.balance<0)
  const before=result.high.steps.find(e=>e.line===firstDip?.line && e.line!=null)
  return {csv,rows,result,firstDip,otherBalance:before?.balance}
}
if (typeof module !== 'undefined') module.exports = {envelope,payday}

