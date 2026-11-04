import {it,expect} from 'vitest';
import {requiredFutureGpa} from '../src/lib/calculations';
it('solves hypothetical cumulative GPA targets without rounding or fabricated grades',()=>{
 expect(requiredFutureGpa(30,3,30,3.5)).toBe(4);expect(requiredFutureGpa(30,3,30,3.8)).toBeNull();expect(requiredFutureGpa(30,4,1,3)).toBe(0);expect(requiredFutureGpa(0,0,10,3.2)).toBe(3.2);expect(requiredFutureGpa(30,4,30,5,10)).toBe(6);expect(requiredFutureGpa(Number.MAX_VALUE,3,Number.MIN_VALUE,3)).toBe(3);
 for(const args of [[-1,3,30,3],[30,NaN,30,3],[30,3,0,3],[30,3,30,5]])expect(()=>requiredFutureGpa(...args as [number,number,number,number])).toThrow(RangeError);
});
