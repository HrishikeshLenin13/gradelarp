import {it,expect} from 'vitest';
import {defaultPolicy} from '../src/lib/model';
const path='../src/lib/calculations.ts';const api=await import(path);
it('keeps unknown courses separate and does not mutate grade inputs',()=>{
 const graded={id:'a',mode:'points',assignments:[{id:'x',status:'graded',categoryId:'a',earned:95,possible:100}]};const unknown={...graded,id:'b',assignments:[]};const input=[graded,unknown];const before=JSON.stringify(input);
 expect(api.gradeDistribution(input,defaultPolicy)).toEqual({graded:1,unknown:1,counts:{A:1}});expect(api.gradeDistribution([],defaultPolicy)).toEqual({graded:0,unknown:0,counts:{}});expect(JSON.stringify(input)).toBe(before);
});
