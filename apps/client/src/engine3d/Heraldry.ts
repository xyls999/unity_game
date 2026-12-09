import * as T from 'three';
import { engraved } from './RelicMaterials';

const brass = new T.MeshStandardMaterial({ color: 0x9e7946, roughness: .43, metalness: .79 });
const gunmetal = new T.MeshStandardMaterial({ color: 0x202c38, roughness: .50, metalness: .69 });
const oxblood = new T.MeshStandardMaterial({ color: 0x631b1a, roughness: .71, metalness: .17 });
engraved(brass,.44,5.7);
engraved(gunmetal,.55,4.7);
const pins = new T.SphereGeometry(.009, 8, 5);
const lozenge = new T.OctahedronGeometry(.031,0);

function crestShape() {
  const s = new T.Shape();
  s.moveTo(-.145,.151);
  s.quadraticCurveTo(-.067,.158,0,.18);
  s.quadraticCurveTo(.067,.158,.145,.151);
  s.lineTo(.132,-.035);
  s.quadraticCurveTo(.12,-.179,0,-.27);
  s.quadraticCurveTo(-.12,-.179,-.132,-.035);
  s.closePath();
  return s;
}
const rim = new T.ExtrudeGeometry(crestShape(),{depth:.015,bevelEnabled:true,bevelThickness:.008,bevelSize:.008,bevelSegments:2,steps:1,curveSegments:9});
const shieldFace = new T.ExtrudeGeometry(crestShape(),{depth:.016,bevelEnabled:true,bevelThickness:.008,bevelSize:.005,bevelSegments:2,steps:1,curveSegments:9});
const spine = new T.BoxGeometry(.017,.245,.018);
const cross = new T.BoxGeometry(.105,.014,.017);

/** Beveled, riveted equipment on the rig, not a texture stuck to the character silhouette. */
export function lodgeShield(root:T.Object3D,paladin:boolean):void {
  const hand=root.getObjectByName('LowerArm_L');
  if(!hand)return;
  const shield=new T.Group();
  shield.name='Heraldic kite shield';
  shield.position.set(.082,-.094,.105);
  shield.rotation.set(.26,.12,-.22);
  shield.scale.setScalar(paladin?1.25:1.13);
  const lip=new T.Mesh(rim,brass);
  lip.position.z=-.008;
  const face=new T.Mesh(shieldFace,paladin?oxblood:gunmetal);
  face.position.set(0,.003,.008);
  face.scale.set(.87,.88,1);
  shield.add(lip,face);
  for(const [x,y] of [[-.131,.12],[.131,.12],[-.115,-.035],[.115,-.035],[-.066,-.158],[.066,-.158],[0,-.23]]){
    const pin=new T.Mesh(pins,brass);
    pin.position.set(x,y,.024);
    shield.add(pin);
  }
  const vertical=new T.Mesh(spine,brass), arm=new T.Mesh(cross,brass), jewel=new T.Mesh(lozenge,oxblood);
  vertical.position.set(0,-.026,.026);arm.position.set(0,.046,.027);jewel.position.set(0,.046,.034);
  shield.add(vertical,arm,jewel);
  hand.add(shield);
}
