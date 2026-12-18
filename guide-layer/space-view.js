import {createMap} from './map.js';
export async function createSpaceView(container,bundle,options={}){
  if(!bundle.space.model3d)return createMap(container,bundle,options);
  const [{createModelViewer},{loadModelAsset}]=await Promise.all([import('./model-viewer.js'),import('./model-loader.js')]);
  const response=await fetch('/api/v1/models/'+bundle.space.model3d.assetId);if(!response.ok)throw Error('3D模型文件未找到');
  const model=await loadModelAsset(await response.json()),viewer=createModelViewer(container,options);viewer.setModel(model);viewer.replace(bundle);return viewer;
}
