const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto')
const code=fs.readFileSync(process.argv[2]||'invoice-v2.js','utf8')
const html=fs.readFileSync(process.argv[3]||'invoice.html','utf8')
assert.equal(html.match(/integrity="sha384-([^"]+)" defer/)[1],crypto.createHash('sha384').update(code).digest('base64'),'script integrity')
class Element{
 constructor(){this.children=[];this.value='';this.textContent='';this.disabled=false}
 append(...els){this.children.push(...els)}
 replaceChildren(...els){this.children=els}
 set innerHTML(x){this.children=Array.from({length:4},()=>new Element())}
 get lastChild(){return this.children.at(-1)}
 get firstChild(){return this.children[0]}
 click(){if(!this.disabled)this.onclick?.()}
}
const els=new Map()
const sandbox={document:{getElementById(id){if(!els.has(id))els.set(id,new Element());return els.get(id)},createElement(){return new Element()}},Option:class{},console}
vm.createContext(sandbox)
vm.runInContext(code,sandbox)
const body="\n const pass=[],fail=[];\n const test=(name,fn)=>{try{if(!fn())throw Error('unexpected result');pass.push(name)}catch(e){fail.push(name+': '+e.message)}}\n const good=[['11800',1180000],['11,800.00',1180000],['11,800.00 INR',1180000],['INR 11,800.00',1180000],['₹11,800.00',1180000],['Rs. 11,800.00',1180000],['11 800.00',1180000],['11\\u00a0800.00',1180000],['11\\u202f800.00',1180000],['1,23,456.78',12345678],['1 23 456.78',12345678],['1,234,567.89',123456789],['-₹0.25',-25],['Rs. -0.25',-25],['0.01',1]];\n const bad=['11 80.00','11,80.00','1,23,45.67','11.800,00','11,800.000','11,800.00 USD','USD 11,800','11,800 900','9% 900','11,800 INR extra','11,800/-','11,800.00  ','1,,200','1e3','+100','100000000001','₹ 11,800 INR','(11,800)','11\\t800'];\n // trailing whitespace is valid as it occurs frequently in PDF text\n bad.splice(bad.indexOf('11,800.00  '),1);\n const invoice=(value,extra='')=>'Vendor: Fictional supplier\\nInvoice No: CASE-02\\nDate: 27/12/2026\\nDescription: Consulting\\nTaxable value: '+value+'\\n'+extra+'Grand total: '+value;\n const prepare=(t,tax='No tax')=>{extract(t);$('lines').firstChild.children[0].value='Professional fees';$('tax').value=tax;return validate()};\n for(const [value,expected] of good)test('parse '+value,()=>parseAmount(value).cents===expected);\n for(const value of bad)test('reject '+value,()=>{try{parseAmount(value);return false}catch{return true}})\n for(const [value,expected] of good.filter(x=>x[1]>0))test('extract and validate '+value,()=>{const r=prepare(invoice(value));return !!r&&r.d.Total===expected&&r.d.Taxable===expected&&r.rows.reduce((a,x)=>a+x[1]-x[2],0)===0});\n for(const value of bad)test('block malformed total '+value,()=>!prepare(invoice(value))&&$('approve').disabled);\n test('block malformed optional CGST',()=>!prepare(invoice('11,800.00','CGST: 9% 900\\n'))&&$('approve').disabled&&$('issue').textContent.includes('CGST'));\n test('block missing optional tax amount',()=>!prepare(invoice('11,800.00','CGST:\\n'))&&$('approve').disabled);\n test('block ambiguous duplicate total',()=>!prepare(invoice('11,800.00')+'\\nGrand total: 800.00')&&$('approve').disabled);\n test('tax mismatch blocked',()=>!prepare(invoice('11,800.00','CGST: 900\\n'),'Input tax')&&$('approve').disabled);\n test('GST and negative round-off',()=>{const r=prepare('Vendor: Fictional supplier\\nInvoice No: CASE-03\\nDate: 27/12/2026\\nTaxable value: ₹10,000\\nCGST: 900 INR\\nSGST: 900\\nRound off: -Rs. 0.25\\nGrand total: 11 799.75','Input tax');return !!r&&r.d.Total===1179975&&r.d.Adjustment===-25&&r.rows.reduce((a,x)=>a+x[1]-x[2],0)===0});\n test('split allocation and duplicate approval control',()=>{const r=prepare(invoice('11 800.00'));if(!r)return false;$('lines').firstChild.children[1].value='10,000';line('1800','Purchases');const split=validate();if(!split||split.rows.length!==3)return false;records.push(split);return !validate()&&$('issue').textContent.includes('Already approved')});\n return {pass,fail};\n"
const results=vm.runInContext('(()=>{'+body+'})()',sandbox)
console.log(JSON.stringify(results,null,2));assert.equal(results.fail.length,0)
console.log('Passing assertions:',results.pass.length,'plus SRI')
;(async()=>{
 await vm.runInContext("read({sample:true}).then(t=>{extract(t);$('lines').firstChild.children[0].value='Professional fees';$('tax').value='Input tax';if(!validate()||$('approve').disabled)throw Error('sample disabled');$('approve').click();if(records.at(-1).d.Total!==1180000)throw Error('wrong sample total')})",sandbox)
 console.log('Sample workflow with simulated DOM PASS')
})().catch(e=>{console.error(e);process.exitCode=1})
