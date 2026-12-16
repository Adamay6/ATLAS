import { readFileSync } from 'node:fs'
import {match as v1} from '../tests/baseline-jobs.ts'
import {match as v2} from '../src/ml/language.ts'
export function evaluate(split='dev'){
 const rows=JSON.parse(readFileSync(new URL('nlp-'+split+'.json',import.meta.url)))
 return Object.fromEntries(Object.entries({v1,v2}).map(([name,run])=>{
 const begin=performance.now()
 let tp=0,fp=0,fn=0,neg=0,excluded=0,exact=0,ambiguous=0,clean=0
 const errors=[]
 for (const [i,[text,target,no]] of rows.entries()){
 const r=run(text,{skills:'Python'}),got=r.found
 const wrong=got.filter(x=>!target.includes(x)),missing=target.filter(x=>!got.includes(x))
 tp+=got.length-wrong.length;fp+=wrong.length;fn+=missing.length
 neg+=no.length;excluded+=no.filter(x=>!got.includes(x)&&r.evidence?.some(e=>e.skill===x&&e.level==='Non requis')).length
 if(/\b(tableau|go|excel|react|c|r|java)\b/i.test(text)){ambiguous++;clean+=Number(!wrong.length&&!missing.length)}
 if(wrong.length||missing.length)errors.push({i,wrong,missing});else exact++
 }
 return [name,{n:rows.length,tp,fp,fn,precision:tp/(tp+fp),recall:tp/(tp+fn),f1:2*tp/(2*tp+fp+fn),exact,neg,excluded,ambiguous,clean,ms:performance.now()-begin,errors}]
 }))
}
if(process.argv[1]?.endsWith('nlp.mjs'))console.log(JSON.stringify(evaluate(process.argv[2]==='test'?'test':'dev'),null,2))
