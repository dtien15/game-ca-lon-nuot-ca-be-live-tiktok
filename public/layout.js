// One source of truth for where things sit on the 1080×1920 broadcast, shared by the
// server (where fish may swim) and the canvas (where the HUD is drawn). The HUD sits
// at the top below TikTok's avatar bar; the sea fills everything under it.
export const WIDTH=1080,HEIGHT=1920,WORLD_OFFSET=210;
// Raise whenever server code changes, so the dashboard can tell an old process apart.
export const BUILD=14;
export const HEADER_HEIGHT=104,STRIP_HEIGHT=64,GUIDE_HEIGHT=174;
export const SAFE_LIMITS=Object.freeze({safeTop:[0,300]});
export const DEFAULT_TOP=170;
export function layoutFor(settings={}){
 const [min,max]=SAFE_LIMITS.safeTop,value=Number(settings.safeTop??DEFAULT_TOP);
 const top=Math.max(min,Math.min(max,Number.isFinite(value)?value:DEFAULT_TOP));
 const header={y:top,h:HEADER_HEIGHT},strip={y:top+HEADER_HEIGHT+6,h:STRIP_HEIGHT};
 // The viewer guide sits under the ranking; the sea starts below whatever is shown.
 const guide={y:strip.y+STRIP_HEIGHT+6,h:settings.showGuide===false?0:GUIDE_HEIGHT};
 const arena={top:guide.h?guide.y+guide.h+8:strip.y+STRIP_HEIGHT+8,bottom:HEIGHT-12};
 return {top,bottom:HEIGHT,middle:(top+HEIGHT)/2,header,strip,guide,arena,
  // Swimming limits in world coordinates (screen y minus WORLD_OFFSET), with room for fish bodies.
  world:{left:60,right:1020,top:arena.top-WORLD_OFFSET+40,bottom:arena.bottom-WORLD_OFFSET-48}};
}
