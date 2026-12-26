'use strict'
const $=id=>document.getElementById(id)
const format = cents=>(cents<0?'−':'')+'$'+(Math.abs(cents)/100).toLocaleString('en-US')
const signed = n=>n>0?'+'+format(n):format(n)
const clock = t=>t===null?'—':String(t).padStart(2,'0')+':00'
const row = (cell,values,mark='')=>'<tr class="'+mark+'">'+values.map(x=>'<'+cell+'>'+x+'</'+cell+'>').join('')+'</tr>'
const witnesses = (trace,caption)=>'<table><caption>'+caption+'</caption><thead>'+
  row('th',['Hour','Entry','Change','Balance'])+'</thead><tbody>'+
  trace.steps.map((e,i)=>row('td',[clock(e.slot),i?'#'+e.line+' '+e.label:e.label,i?signed(e.cents):'—',format(e.balance)],i===trace.at?'hit':'')).join('')+'</tbody></table>'
function draw(s){
  const svg=$('plot'), w=svg.clientWidth,h=svg.clientHeight
  if (!w||!h) return
  const compact=w<460, left=compact?38:52,right=compact?16:30, last=s.low.steps.length-1
  const min=Math.min(-5000,Math.floor(s.low.floor/5000)*5000)
  const peak=Math.max(...s.high.steps.map(e=>e.balance))
  const max=Math.max(10000,Math.ceil(peak/5000)*5000)
  const x=i=>left+(w-left-right)*i/last
  const y=c=>14+(h-47)*(max-c)/(max-min)
  const tag=(a,b,txt,anchor='end')=>'<text text-anchor="'+anchor+'" x="'+a+'" y="'+b+'">'+txt+'</text>'
  let image='<rect x="'+left+'" y="'+y(0)+'" width="'+(x(last)-left)+'" height="'+(y(min)-y(0))+'" fill="#fff0e7"/>'
  for(const amount of new Set([min,0,max,Math.round(max/20000)*10000])){
    if(amount===max && max===10000)continue
    image+='<path d="M'+left+' '+y(amount)+' H'+x(last)+'" stroke="'+(amount?'#d9e1e5':'#994223')+'" stroke-width="1"/>'+tag(left-6,y(amount)+4,format(amount))
  }
  const labels=['Open','1st','2nd','3rd','Close']
  labels.forEach((name,i)=>{image+=tag(x(i),h-9,name,'middle')})
  for(const [path,color,dash] of [[s.low,'#b13e21',''],[s.high,'#154e91','8 5']]){
    const d=path.steps.map((e,i)=>(i?'H'+x(i)+' V':'M'+x(i)+' ')+y(e.balance)).join(' ')
    image+='<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="3" stroke-linejoin="round" stroke-dasharray="'+dash+'"/>'
    path.steps.forEach((e,i)=>{
      image+='<circle cx="'+x(i)+'" cy="'+y(e.balance)+'" r="'+(dash?3:5)+'" fill="'+color+'"><title>'+e.label+' · '+format(e.balance)+'</title></circle>'
    })
  }
  svg.innerHTML=image
  svg.setAttribute('aria-label','Balances after each posting. Debits first '+s.low.steps.map(e=>format(e.balance)).join(', ')+'. Credits first '+s.high.steps.map(e=>format(e.balance)).join(', '))
}
let state
function render(){
  const opening=Number($('opening').value)*100
  const slot=Number(document.querySelector('input[name=timing]:checked').value)
  const {csv,rows,result:s,firstDip,otherBalance}=payday(opening,slot)
  $('source').textContent=csv
  $('finding').textContent=firstDip
    ?'CSV line '+firstDip.line+' · '+firstDip.label+' leaves '+format(firstDip.balance)+' on the debit-first path and '+format(otherBalance)+' on the credit-first path.'
    :'Neither path crosses below zero. Match the line numbers to the original CSV.'
  state=s
  $('openingText').textContent=format(opening)
  $('opening').setAttribute('aria-valuetext',format(opening))
  $('list').innerHTML=rows.sort((a,b)=>a.slot-b.slot).map(r=>
    '<tr><td>'+clock(r.slot)+'</td><td>#'+r.line+' '+r.label+'</td><td class="'+(r.cents>0?'positive':'negative')+'">'+signed(r.cents)+'</td></tr>').join('')
  $('status').textContent={possible:'The order matters',inevitable:'Every order dips below zero',none:'No dip below zero'}[s.risk]
  $('explanation').textContent=s.risk==='possible'
    ?'Rent first takes the balance to '+format(s.low.floor)+'. Pay first keeps it at '+format(s.high.floor)+' or above. Both paths close at '+format(s.close)+'.'
    :s.risk==='none'?'Even the lowest balance stays at '+format(s.low.floor)+' or above. The paths '+(slot===9?'diverge for one posting.':'overlap because the order is fixed.')
    :'Rent posts before pay. The account reaches '+format(s.low.floor)+' even though the day ends at '+format(s.close)+'.'
  $('low').textContent=format(s.low.floor)
  $('low').classList.toggle('below',s.low.floor<0)
  $('high').textContent=format(s.high.floor)
  $('end').textContent=format(s.close)
  $('annotation').textContent=s.buffer?format(s.buffer)+' more at opening would bring the lowest point to exactly $0.':'All allowed orders stay at or above $0 in this example.'
  $('cover').hidden=!s.buffer
  $('paths').innerHTML=witnesses(s.low,'Debits first')+witnesses(s.high,'Credits first')
  draw(s)
}
$('opening').addEventListener('input',render)
document.querySelectorAll('[name=timing]').forEach(el=>el.addEventListener('change',render))
$('cover').addEventListener('click',()=>{
  $('opening').value=String(Number($('opening').value)+state.buffer/100)
  $('opening').focus({preventScroll:true})
  render()
})
$('reset').addEventListener('click',()=>{
  $('opening').value='120'
  document.querySelector('[name=timing][value="9"]').checked=true
  $('method').open=false
  $('trail').open=false
  render()
})
document.querySelector('a[href="#method"]').addEventListener('click',()=>{$('method').open=true})
window.addEventListener('resize',()=>draw(state))
render()
