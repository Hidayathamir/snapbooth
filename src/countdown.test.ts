import {test,expect} from 'vitest'
import {remaining} from './countdown'
test('three full seconds',()=>expect([0,999,1000,2000,2999,3000,4000].map(remaining)).toEqual([3,3,2,1,1,0,0]))
