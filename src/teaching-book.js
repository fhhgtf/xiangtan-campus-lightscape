export function createTeachingBook(canvas,{knowledgeOnly=false}={}) {
  const book=document.createElement('aside');
  book.className='teaching-book';
  book.hidden=true;
  book.setAttribute('aria-label','第三教学楼介绍卡片');
  const root=book.attachShadow({mode:'open'});
  root.innerHTML='<link rel="stylesheet" href="'+new URL('./teaching-book.css',import.meta.url).href+'">'+
    '<div class="board-wrap"><div class="board" aria-hidden="true"></div><button class="close" aria-label="关闭卡片" title="关闭">×</button></div>';
  canvas.parentElement.append(book);
  const closeButton=root.querySelector('.close');
  let enabled=!knowledgeOnly,selected='';
  function close(){book.hidden=true;}
  function select(id,{force=false}={}){
    selected=id;
    if(id!=='teaching3'||(!enabled&&!force)){close();return;}
    if(book.hidden){
      book.hidden=false;
      const board=root.querySelector('.board');
      board.classList.remove('is-opening');
      void board.offsetWidth;
      board.classList.add('is-opening');
    }
  }
  select.setKnowledgeMode=active=>{
    enabled=!!active;
    if(!enabled){close();return;}
    if(selected==='teaching3'&&book.hidden)select('teaching3');
  };
  closeButton.onclick=close;
  window.addEventListener('keydown',e=>{if(!book.hidden&&e.key==='Escape')close();});
  return select;
}
