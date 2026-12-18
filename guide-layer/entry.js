const params=new URLSearchParams(location.search),id=params.get('spaceId');
if(id==='campus-test'||params.get('view')==='knowledge')await import('./app.js');
else if(id){
  let model=false;try{const r=await fetch('/api/v1/spaces/'+encodeURIComponent(id)+'/bundle');if(r.ok)model=!!(await r.json()).space.model3d;}catch{}
  if(model||location.pathname==='/scene')await import('./model-page.js');else await import('./app.js');
}else await import('./scene.js');
