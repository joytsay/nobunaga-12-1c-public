import * as T from 'three'

// Each rigid bone shares geometry and material with its counterpart on
// other same-team units. Its world transform still comes from the live rig.
// Cloaks have per-vertex motion and stay on their own draw path.
export function groupRigs(scene,actors){
 const pages=new Map(),capacity=24
 function bind(rig){
  const nodes=[]
  rig.traverse(node=>{
   if(!node.isMesh||node.material.userData.fabric)return
   node.layers.disable(0)
   let set=pages.get(node.geometry)
   if(!set){
    set={geometry:node.geometry,material:node.material,batches:[],used:0}
    pages.set(node.geometry,set)
   }
   nodes.push({node,set})
  })
  return nodes
 }
 // The renderer invokes this after world matrix propagation and before
 // collecting visible objects. Skip every culled rig, even if still alive.
 function flush(){
  for(const set of pages.values())set.used=0
  for(const a of actors.values()){
   if(!a.root.visible||!a.bones)continue
   for(const {node,set} of a.bones){
    const n=set.used++,page=Math.floor(n/capacity)
    let batch=set.batches[page]
    if(!batch){
     batch=new T.InstancedMesh(set.geometry,set.material,capacity)
     batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
     batch.matrixAutoUpdate=false;batch.frustumCulled=false
     set.batches.push(batch);scene.add(batch)
    }
    batch.setMatrixAt(n%capacity,node.matrixWorld)
   }
  }
  for(const set of pages.values())for(let i=0;i<set.batches.length;i++){
   const b=set.batches[i]
   b.count=Math.max(0,Math.min(capacity,set.used-i*capacity))
   b.visible=b.count>0
   if(b.visible){
    b.instanceMatrix.clearUpdateRanges()
    b.instanceMatrix.addUpdateRange(0,b.count*16)
    b.instanceMatrix.needsUpdate=true
   }
  }
 }
 return {bind,flush}
}
