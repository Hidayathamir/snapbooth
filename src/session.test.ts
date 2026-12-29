import {test,expect} from 'vitest'
import {replace} from './session'
test('replace only selected slot',()=>{
 const old=[1,2,3,4]
 expect(replace(old,1,9)).toEqual([1,9,3,4])
 expect(old[1]).toBe(2)
})
