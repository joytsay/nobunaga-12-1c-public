export function mobileBrowser(nav,coarse) {
 return !!(nav.userAgentData?.mobile ||
  /Android|iPhone|iPod|iPad|Mobile|Windows Phone/i.test(nav.userAgent) ||
  (nav.maxTouchPoints>1 && (/Macintosh|MacIntel/.test(nav.userAgent+' '+nav.platform)||coarse)))
}
export function stickVector(x,y,r){
 const size=Math.hypot(x,y)
 if(size<r*.12)return [0,0]
 const scale=1/Math.max(size,r)
 return [x*scale,y*scale]
}
