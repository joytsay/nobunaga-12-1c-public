// The ground plan, taken from the 12.1c map. Its playable field is 16384 by 16384
// map units; one arena unit is three of them. East and west are swapped so that
// 織田軍 keeps its place at the lower left. Camps are the map's own barracks
// (軍營) and forward cavalry posts (騎兵營); the third road goes around the corner.
export const world=5460
export const edge=30,far=world-edge
export const onMap=(x,y)=>[(8192-x)/3,(8192-y)/3].map(Math.round)
const plan=[
 [[6240,-6432],[6656,-4224],[6336,-832],[6600,6400],[-832,6272],[-3904,6080],[-5984,5696]],
 [[6240,-6432],[4608,-5184],[2720,-3392],[0,0],[-3488,1952],[-4544,4384],[-5984,5696]],
 [[6240,-6432],[3776,-6272],[128,-6304],[-6400,-6300],[-6272,896],[-6336,3904],[-5984,5696]]
]
export const lanes=plan.map(l=>l.map(p=>{const [x,y]=onMap(...p);return {x,y}}))
// Shops, inns and shrines that stand away from the roads.
export const landmarks=[[-1952,-960],[-5984,-7424],[7200,7936],[-5440,-7900],[4608,7800],[-500,900],[3584,3776],[-3968,-2624],[-4032,-4096],[2560,3392],
 [4300,126],[-1500,3500],[1600,-900],[-4700,-900],[4300,5000],[1400,-4700]].map(p=>{const [x,y]=onMap(...p);return {x,y}})
