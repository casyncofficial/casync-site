'use strict'
const $=id=>document.getElementById(id),cdn='https://cdn.jsdelivr.net/npm/',pdfBase=cdn+'pdfjs-dist@4.10.38/build/'

const assets=new Map()
async function verified(url,integrity){
 if(!assets.has(url)){
 const res=await fetch(url,{integrity,credentials:'omit',referrerPolicy:'no-referrer'})
 if(!res.ok)throw Error('Library unavailable')
 assets.set(url,URL.createObjectURL(new Blob([await res.arrayBuffer()],{type:'text/javascript'})))
 }
 return assets.get(url)
}
async function loader(path,hash){
 const url=await verified(cdn+path,'sha384-'+hash)
 await new Promise((ok,no)=>{const s=document.createElement('script');s.src=url;s.onload=ok;s.onerror=no;document.head.append(s)})
}
async function scan(canvas){
 if(!window.Tesseract)await loader('tesseract.js@5.1.1/dist/tesseract.min.js','GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F')
 const worker=await Tesseract.createWorker('eng',1,{workerBlobURL:false,workerPath:await verified(cdn+'tesseract.js@5.1.1/dist/worker.min.js','sha384-zxn+VqofFzXpH99dUb3fa4ywoSBQJPy6/6oEaJHPlblZXr53a0g1Jl6720vgSzB7'),corePath:(await verified(cdn+'tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm.js','sha384-YM1G+zaWYy9VSRP2C101LCgzh7n3Hqb6OEm9qDoZYgCADsni3nnECskC3WialQB7'))+'#core.js',langPath:cdn+'@tesseract.js-data/eng@1.0.0/4.0.0_best_int'})
 try{return (await worker.recognize(canvas)).data.text}finally{await worker.terminate()}
}
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;$('images').append(c);return c
}
async function read(f){
 if(f.sample)return 'Vendor: Northwind Demo\nInvoice No: INV-2045\nDate: 26/12/2026\nDescription: Consulting\nTaxable value: 10,000.00\nCGST: 900\nSGST: 900\nGrand total: 11,800'
 if(f.size>10485760)throw Error('File over 10 MB. Choose a smaller copy.')
 if(/\.pdf$/i.test(f.name)){
 const lib=await import(await verified(pdfBase+'pdf.min.mjs','sha384-+0ti2moQlmLN7WZHE2RHIf5lV8hHxhxEalN0il3YZceG26fUPyOkR0hp9daxk1i7'));lib.GlobalWorkerOptions.workerSrc=await verified(pdfBase+'pdf.worker.min.mjs','sha384-ToeVvShCxKc6CEvhHeMt0Q8A06pSPDbAlngO9nokrDmh914gk/pYd0N7D0a4Lz2o')
 const doc=await lib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false,disableAutoFetch:true}).promise
 try{
 if(doc.numPages>6)throw Error('PDF exceeds six pages.')
 let out=''
 for(let i=1;i<=doc.numPages;i++){
 const p=await doc.getPage(i),view=p.getViewport({scale:1}),viewport=p.getViewport({scale:Math.min(2.5,2200/Math.max(view.width,view.height))}),c=canvas(viewport.width,viewport.height)
 await p.render({canvasContext:c.getContext('2d'),viewport}).promise
 let text=(await p.getTextContent()).items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('')
 out+=(text.trim().length>35?text:await timedScan(c))+'\n'
 }return out
 }finally{await doc.destroy()}
 }
 if(!/\.(png|jpe?g|webp)$/i.test(f.name))throw Error('Unsupported file.')
 const im=await createImageBitmap(f),scale=Math.min(1,2600/Math.max(im.width,im.height)),c=canvas(im.width*scale,im.height*scale)
 c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close();return scan(c)
}
const patterns={Vendor:'(?:vendor|supplier|seller|from)(?: name)?',Invoice:'(?:invoice|bill|inv) *(?:no\\.?|number|#)',Date:'(?:invoice |bill )?date','Due date':'due date',Description:'description|particulars',PO:'po(?: no.?)?',GSTIN:'(?:vendor |supplier )?gstin',PAN:'pan','HSN/SAC':'hsn/sac|hsn|sac',Bank:'bank name',Account:'(?:bank )?(?:account|a/c|acc) *(?:no.?|number)',IFSC:'ifsc(?: code)?'}
const amounts={Taxable:'taxable (?:amount|value)|sub *total|basic amount',CGST:'cgst',SGST:'sgst',IGST:'igst',Cess:'cess',Adjustment:'round *off|adjustment',Total:'grand total|invoice (?:total|value)|total amount|amount payable|total'}
const keys=Object.keys({...patterns,...amounts}),inputs={},queue=[],records=[],rules=new Map()
for(const k of keys){
 const l=document.createElement('label');l.textContent=k;const input=document.createElement('input');input.autocomplete='off';input.spellcheck=false;inputs[k]=input;l.append(input);$('fields').append(l)
}
$('reset').onclick=()=>$('columns').value=keys.filter(k=>!['Bank','Account','PAN','IFSC'].includes(k)).join(', ')
$('reset').click();$('all').onclick=()=>$('columns').value=keys.join(', ')
$('ledgers').oninput=()=>$('choices').replaceChildren(...$('ledgers').value.split('\n').map(v=>new Option(v,v)))
$('ledgers').oninput()
function line(amount='',ledger=''){
 const r=document.createElement('div');r.innerHTML='<input list="choices" placeholder="Ledger" aria-label="Ledger"><input placeholder="Amount" aria-label="Amount"><input placeholder="Centre" aria-label="Cost centre"><button aria-label="Remove allocation">×</button>'
 r.children[0].value=ledger;r.children[1].value=amount;r.lastChild.onclick=()=>{r.remove();validate()};$('lines').append(r)
}
$('split').onclick=()=>{line();validate()}
// Parse the entire amount, never a matching numeric suffix. Only INR invoices are supported.
function parseAmount(raw){
 let s=raw.trim().replace(/[\u00a0\u202f]/g,' ')
 const currency='(?:INR|Rs\\.?|₹)'
 const prefix=new RegExp('^'+currency+'[ \\t]*','i'),suffix=new RegExp('[ \\t]*'+currency+'$','i')
 let sign=''
 if(s.startsWith('-')){sign='-';s=s.slice(1).trimStart()}
 if(prefix.test(s)){s=s.replace(prefix,'');if(s.startsWith('-')&&!sign){sign='-';s=s.slice(1).trimStart()}}
 else s=s.replace(suffix,'')
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3}|\d{1,3}(?: \d{3})+|\d{1,2}(?: \d{2})* \d{3})(?:\.\d{1,2})?$/.test(s))throw Error('Check amount formatting; enter one INR amount with up to two decimals.')
 const normalized=sign+s.replace(/[, ]/g,'')
 const [whole,fraction='']=normalized.replace(/^-/,'').split('.')
 const n=Number(whole)*100+Number(fraction.padEnd(2,'0'))
 if(!Number.isSafeInteger(n)||n>1e13)throw Error('Amount exceeds supported range.')
 return {value:normalized,cents:sign?-n:n}
}
function extractAmount(t,p){
 const rows=[...t.matchAll(new RegExp('^[ \\t\\u00a0\\u202f]*(?:'+p+')(?=[^a-z0-9_]|$)[ \\t\\u00a0\\u202f:#]*(.*)$','gim'))]
 if(!rows.length)return ''
 if(rows.length>1)return 'Review: multiple matching amounts'
 const raw=rows[0][1].trim()
 try{return parseAmount(raw).value}catch(e){return raw||'Review: missing amount'}
}
function extract(t){
 for(const [k,p] of Object.entries({...patterns,...amounts})){
 const m=t.match(new RegExp('^[ \\t]*(?:'+p+')(?=[ \\t:#-])[ \\t:#]*(.*)$','im'))
 let v=m?.[1].trim()||''
 if(k in amounts)v=extractAmount(t,p)
 inputs[k].value=v
 }
 $('lines').replaceChildren();line(inputs.Taxable.value,rules.get(inputs.Description.value.toLowerCase()))
 $('tax').value='';$('remember').checked=false;validate()
}
function cents(x){
 if(!x)return 0
 return parseAmount(x).cents
}
function validate(){
 $('approve').disabled=true;$('journal').textContent=''
 try{
 const d=Object.fromEntries(keys.map(k=>[k,inputs[k].value.trim()]))
 if(!d.Vendor||!d.Invoice||!d.Date||!d.Total||!d.Taxable)throw Error('Enter vendor, invoice number, date, taxable value and total.')
 if(records.some(x=>x.d.Vendor.toLowerCase()===d.Vendor.toLowerCase()&&x.d.Invoice.toLowerCase()===d.Invoice.toLowerCase()))throw Error('Already approved in this batch. Check the invoice number or skip.')
 for(const k in amounts){try{d[k]=cents(d[k])}catch(e){throw Error(k+': '+e.message)}if(k!=='Adjustment'&&d[k]<0)throw Error('Only positive bills supported.')}
 if(d.Total<=0||d.Taxable<=0||Object.keys(amounts).reduce((s,k)=>s+d[k],0)!==2*d.Total)throw Error('Taxable value + taxes + adjustment must equal the invoice total.')
 if(d.IGST&&(d.CGST||d.SGST))throw Error('Check mixed GST types.')
 const rows=[...$('lines').children].map(r=>[r.children[0].value.trim(),cents(r.children[1].value.trim()),0,r.children[2].value.trim()])
 if(rows.some(r=>!r[0]||r[1]<=0)||rows.reduce((s,r)=>s+r[1],0)!==d.Taxable)throw Error('Select a ledger for each line and allocate the full taxable value.')
 const tax=$('tax').value
 if(!tax||tax==='No tax'&&(d.CGST+d.SGST+d.IGST+d.Cess))throw Error('Check the tax treatment.')
 for(const k of ['CGST','SGST','IGST','Cess','Adjustment'])if(d[k])rows.push([k==='Adjustment'?k:tax+' '+k,Math.max(0,d[k]),Math.max(0,-d[k]),''])
 rows.push([d.Vendor,0,d.Total,''])
 $('journal').textContent=rows.map(([l,a,b,c])=>l+' '+c+'   '+(a?'Dr ':'Cr ')+((a||b)/100).toFixed(2)).join('\n')
 $('issue').textContent='';$('approve').disabled=false;return {d,rows}
 }catch(e){$('issue').textContent=e.message}
}
$('work').oninput=validate
async function next(){
 $('work').hidden=true;$('images').replaceChildren();$('raw').textContent='';$('notice').textContent=''
 $('total').textContent=records.length+' approved';$('download').disabled=!records.length
 $('empty').hidden=!!(queue.length||records.length)
 if(!queue.length)return
 const f=queue[0];$('name').textContent=f.name;$('notice').textContent='Reading '+f.name+' · '+queue.length+' remaining. First scan can take a minute.'
 try{
 const t=await read(f);$('raw').textContent=t;extract(t);$('notice').textContent=queue.length+' remaining · Review all fields before approval.'
 }catch(e){extract('');$('notice').textContent='Could not read this file. Enter manually or skip. '+e.message}
 $('work').hidden=false
}
function enqueue(fs){const start=!queue.length;queue.push(...fs);if(start)next()}
$('open').onclick=()=>$('files').click();$('files').onchange=e=>{enqueue([...e.target.files]);e.target.value=''}
$('drop').ondragover=e=>e.preventDefault();$('drop').ondrop=e=>{e.preventDefault();enqueue([...e.dataTransfer.files])}
$('demo').onclick=()=>enqueue([{sample:true,name:'Fictional sample invoice'}])
$('skip').onclick=()=>{queue.shift();next()}
$('approve').onclick=()=>{
 const r=validate();if(!r)return
 if($('remember').checked&&$('lines').children.length===1&&r.d.Description)rules.set(r.d.Description.toLowerCase(),r.rows[0][0])
 records.push(r);const el=document.createElement('section');el.textContent=r.d.Invoice+' · '+r.d.Vendor+' · ₹'+r.d.Total/100+'   '
 const b=document.createElement('button');b.className='alt';b.textContent='Remove';b.onclick=()=>{records.splice(records.indexOf(r),1);el.remove();$('total').textContent=records.length+' approved';$('download').disabled=!records.length;validate()};el.append(b);$('history').append(el);$('skip').click()
}
$('download').onclick=async()=>{
 try{
 const cols=$('columns').value.split(',').map(x=>x.trim())
 if(cols.some(k=>!keys.includes(k))||new Set(cols).size!==cols.length)throw Error('Check register columns in export settings for unknown or duplicate names.')
 if(!window.ExcelJS)await loader('exceljs@4.4.0/dist/exceljs.min.js','Pqp51FUN2/qzfxZxBCtF0stpc9ONI6MYZpVqmo8m20SoaQCzf+arZvACkLkirlPz')
 const w=new ExcelJS.Workbook()
 function sheet(name,head,data){
 const s=w.addWorksheet(name,{views:[{state:'frozen',ySplit:1}]});s.addRow(head);s.addRows(data);s.columns.forEach(c=>c.width=24);s.getRow(1).eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF12685B'}}})
 }
 for(const [name,h] of [['Register',cols],['GST working',['Invoice','Vendor','GSTIN',...Object.keys(amounts)]]])sheet(name,h,records.map(({d})=>h.map(k=>k in amounts?d[k]/100:d[k])))
 sheet('Journal',['Invoice','Date','Ledger','Debit','Credit','Cost centre'],records.flatMap(({d,rows})=>rows.map(([l,a,b,c])=>[d.Invoice,d.Date,l,a/100,b/100,c])))
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([await w.xlsx.writeBuffer()]));link.download='CASync-Invoices.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }catch(e){$('notice').textContent=e.message}
}
async function timedScan(c){
 let timer
 try{return await Promise.race([scan(c),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Scan timed out.')),90000)})])}finally{clearTimeout(timer)}
}

$('clear').onclick=()=>{if(confirm('Clear all invoices, ledgers and approvals in this tab? Downloads will remain on your device.'))location.reload()}
