import * as THREE from 'three';
import { createLibraryModel } from './library.js';

import { createPhotoLibrary } from './library-photo.js';
import { libraryAngle } from './library-site.js';

// Restore the detailed facade inside the CURRENT library envelope. This
// changes its architecture, never the campus anchor or neighbouring models.
export function restoreLibraryAppearance({group,outline,height,mats,box,instanced,sign,photoLibrary=false}) {
  const target=new THREE.Box3(
    new THREE.Vector3(Math.min(...outline.map(p=>p[0])),.06,Math.min(...outline.map(p=>p[1]))),
    new THREE.Vector3(Math.max(...outline.map(p=>p[0])),height+.6,Math.max(...outline.map(p=>p[1]))));
  const detail=photoLibrary?createPhotoLibrary({box,instanced}):createLibraryModel({position:{x:0,z:0},mats,box,instanced,sign});
  const source=new THREE.Box3().setFromObject(detail),sourceSize=source.getSize(new THREE.Vector3()),sourceCentre=source.getCenter(new THREE.Vector3());
  // Keep the existing SVG library's long facade direction, including which
  // side faces its approach. No rotation is applied to the campus root.
  const angle=libraryAngle,cos=Math.cos(angle),sin=Math.sin(angle);
  const aligned=outline.map(([x,z])=>[cos*x-sin*z,sin*x+cos*z]);
  const minX=Math.min(...aligned.map(p=>p[0])),maxX=Math.max(...aligned.map(p=>p[0]));
  const minZ=Math.min(...aligned.map(p=>p[1])),maxZ=Math.max(...aligned.map(p=>p[1]));
  detail.scale.set((maxX-minX)/sourceSize.x,(target.max.y-target.min.y)/sourceSize.y,(maxZ-minZ)/sourceSize.z);
  detail.position.set((minX+maxX)/2-sourceCentre.x*detail.scale.x,
    target.min.y-source.min.y*detail.scale.y,(minZ+maxZ)/2-sourceCentre.z*detail.scale.z);
  const oriented=new THREE.Group();oriented.name='library-restored-orientation';oriented.rotation.y=angle;oriented.add(detail);
  const fitted=new THREE.Group();fitted.name='library-locked-envelope';fitted.add(oriented);
  // The source outline has pixel-stepped edges; matching its exact existing
  // world envelope avoids an increase in width/depth from the eaves or stairs.
  fitted.updateMatrixWorld(true);
  const rotated=new THREE.Box3().setFromObject(fitted),size=rotated.getSize(new THREE.Vector3()),centre=rotated.getCenter(new THREE.Vector3()),targetSize=target.getSize(new THREE.Vector3()),targetCentre=target.getCenter(new THREE.Vector3());
  fitted.scale.set(targetSize.x/size.x,1,targetSize.z/size.z);
  fitted.position.set(targetCentre.x-centre.x*fitted.scale.x,0,targetCentre.z-centre.z*fitted.scale.z);
  // Put both reference photographs' blue-grey projecting canopy back.
  const eaves=detail.getObjectByName('library-roof-eaves');
  if (!photoLibrary) eaves.traverse(object=>{if(object.isMesh&&object.material?.color&&!/lightwell/.test(object.name)){object.material=object.material.clone();object.material.color.set(/lattice|rafter/.test(object.name)?0x425664:0x627584);}});
  group.add(fitted);
  group.userData.photoLibrary=photoLibrary;
  group.userData.libraryAppearanceRestored=true;
  group.userData.lockedLocalEnvelope={min:target.min.toArray(),max:target.max.toArray()};
  group.userData.referenceFeatures={...detail.userData.referenceFeatures,style:'user library screenshots',dimensions:'current envelope retained'};
  group.userData.entrance={location:'recessed central entrance under terrace',direction:[sin,cos]};
  return detail;
}
