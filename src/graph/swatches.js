// Presets expand before graph validation. All override values still pass
// through the normal material, PNG and texture limits.
const palette={
  weathered:['#9b7a57',.83,0,'timber'],bark:['#785240',.94,0,'bark'],
  polished:['#deae66',.16,.88,'brush',.45],rust:['#ad5734',.83,.28,'pitted'],
  concrete:['#a29a8d',.88,0,'pitted'],sand:['#dbc49a',.89,0,'fleck'],mud:['#73513e',.38,0,'mineral'],
  gravel:['#928877',.91,0,'pitted'],moss:['#688341',.96,0,'mottled'],leaves:['#708d37',.66,0,'mottled'],
  wood:['#ad6237',.67,0,'timber'],paint:['#a9342e',.31,.28,'fleck',.32],
  steel:['#a2b5c2',.34,.77,'brush'],glass:['#ccedfa',.13,.12,null,.9],
  stone:['#988579',.86,0,'mineral'],soil:['#835441',.96,0,'mineral'],
  water:['#307988',.29,.17,'ripple'],grass:['#6b8446',.91,0,'fleck'],
  fabric:['#366677',.91,0,'weave'],leather:['#854728',.58,.04,'fleck',.09],
  ceramic:['#f4ebd9',.28,0,null,.52],paper:['#efdfba',.92,0,'fleck'],
  skin:['#b0724f',.76,0],hair:['#492531',.61,0,'brush'],fur:['#bd6434',.89,0,'fleck']
};
export const finishes=Object.keys(palette);
export function swatches(materials){
  if(!materials||Object.getPrototypeOf(materials)!==Object.prototype)throw Error('Invalid materials');
  return Object.fromEntries(Object.entries(materials).map(([key,spec])=>{
    if(spec?.finish===undefined)return [key,spec];
    const {finish,...rest}=spec;
    if(!finishes.includes(finish))throw Error('Unknown material finish');
    const [color,roughness,metalness,type,clearcoat]=palette[finish];
    return [key,{color,roughness,metalness,
      ...(type?{texture:{type,accent:finish==='wood'?'#896f5f':'#c2bfba',tile:[3,3]},bump:.012}:{}),
      ...(clearcoat?{clearcoat}:{}),...(finish==='fabric'||finish==='fur'?{sheen:.4}:{}),...rest}];
  }));
}
