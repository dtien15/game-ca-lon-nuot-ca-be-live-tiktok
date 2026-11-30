// "Đồ sỹ": looks only, never power. Every item opens at a fixed milestone (no random
// draws), and most are earned just by playing and interacting.
export const COSMETICS=Object.freeze([
 {key:'party',slot:'hat',name:'Nón tiệc',stat:'likes',need:1000,how:'Thả 1.000 tim'},
 {key:'noel',slot:'hat',name:'Nón Noel',stat:'likes',need:300,how:'Thả 300 tim mùa Giáng Sinh',season:'noel'},
 {key:'pirate',slot:'hat',name:'Nón cướp biển',stat:'kills',need:10,how:'Ăn 10 cá'},
 {key:'horns',slot:'hat',name:'Sừng thợ săn boss',stat:'bossKills',need:3,how:'Góp sức hạ 3 boss'},
 {key:'crown',slot:'hat',name:'Vương miện',stat:'wins',need:3,how:'Thắng 3 ván'},
 {key:'halo',slot:'hat',name:'Hào quang đại gia',stat:'coins',need:10,how:'Tặng 10 xu'},
 {key:'hearts',slot:'trail',name:'Vệt trái tim',stat:'likes',need:3000,how:'Thả 3.000 tim'},
 {key:'stars',slot:'trail',name:'Vệt sao',stat:'rounds',need:5,how:'Chơi 5 ván'},
 {key:'fire',slot:'trail',name:'Vệt lửa',stat:'kills',need:30,how:'Ăn 30 cá'},
 {key:'rainbow',slot:'trail',name:'Vệt cầu vồng',stat:'likes',need:10000,how:'Thả 10.000 tim'},
 {key:'gold',slot:'trail',name:'Vệt hoàng kim',stat:'coins',need:99,how:'Tặng 99 xu'}
].map(c=>Object.freeze(c)));
export const SLOTS=Object.freeze(['hat','trail']);
export const SEASONS=Object.freeze(['auto','noel','off']);
// Christmas dressing runs from 20 November to the end of December.
export const activeSeason=(setting,date=new Date())=>setting==='noel'?'noel':setting==='off'?'off':date.getMonth()===11||(date.getMonth()===10&&date.getDate()>=20)?'noel':'off';

// Lifetime totals: saved records plus what the fish has done in the running round.
export function statsOf(p,record){
 const sum=key=>(record?.[key]??0)+(p[key]??0);
 return {likes:sum('likes'),kills:sum('kills'),bossKills:sum('bossKills'),coins:sum('coins'),wins:record?.wins??0,rounds:record?.rounds??0};
}
// A seasonal item stays owned afterwards once it has been earned.
export function unlocked(stats,season,kept=[]){
 return COSMETICS.filter(c=>kept.includes(c.key)||((!c.season||c.season===season)&&stats[c.stat]>=c.need)).map(c=>c.key);
}
export const itemOf=key=>COSMETICS.find(c=>c.key===key)??null;
