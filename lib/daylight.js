// One server clock drives the sky and dial on every device.
export function dusk(tick){
 const t=tick%2100
 const x=Math.max(0,Math.min(1,(t-1000)/255,(2100-t)/255))
 return x*x*(3-2*x)
}
