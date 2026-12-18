const override=new URLSearchParams(location.search).get('guideServer');
const destination=new URL('/admin?spaceId=campus-test',override||`${location.protocol}//${location.hostname}:4180`);
if(['http:','https:'].includes(destination.protocol)){document.getElementById('new-admin').href=destination.href;location.replace(destination.href);}
