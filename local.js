(() => {
 const root = new URL('./', document.currentScript.src)
 const map = path => {
  if (path === location.origin + '/api/rpc') return 'https://solana.publicnode.com'
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return path
  if(root.pathname === '/') return path
  let [file, hash] = path.split('#')
  if (file === '/') file = '/index.html'
  if (/^\/(launch|docs|s\/[^/.]+)$/.test(file)) file+='.html'
  if (file.startsWith('/api/')) file+='.json'
  return new URL(file.slice(1),root).href + (hash ? '#'+hash : '')
 }
 window.localBitPath=map
 const nativeFetch=window.fetch.bind(window)
 window.fetch=(url,opt)=>nativeFetch(map(url),opt)
 const notify = msg=>{
  let node=document.querySelector('#local-info')
  if(!node){
   node=document.createElement('dialog')
   node.id='local-info'
   node.style='padding:26px;max-width:min(420px,88vw);border:1px solid #222;background:white;color:#171717;text-align:left;line-height:1.45'
   node.innerHTML='<strong>Kabutoshi preview</strong><p style="margin:15px 0;font-size:16px"></p><button type="button" style="background:#161616;color:white;padding:10px 20px;font:inherit;cursor:pointer">Close</button>'
   node.querySelector('button').onclick=()=>node.close()
   document.body.append(node)
  }
  node.querySelector('p').textContent=msg
  if (document.querySelector('#how') && !node.querySelector('a')) {
   const link=document.createElement('a')
   link.href='#how'
   link.textContent='Follow the field notes'
   link.onclick=()=>node.close()
   node.append(link)
  }
  node.showModal()
 }
 document.addEventListener('click',e=>{
  const button=e.target.closest('#release,#release2')
  if (!button) return
  e.preventDefault();e.stopImmediatePropagation()
  notify(button.id.startsWith('release')?'Live mining is off in this preview. Scroll through the field notes to follow the beetles from a block header to a share.':'You can edit your launch and preview its artwork here. Transactions are unavailable in this preview.')
 },true)
 document.addEventListener('submit',e=>{if(e.target.id==='form' && e.target.onsubmit)return;e.preventDefault();e.stopImmediatePropagation();notify('This preview cannot submit transactions.')},true)
 document.addEventListener('DOMContentLoaded',()=>{
  if(root.pathname!=='/') for (const a of document.links) {
    const v=a.getAttribute('href')
    if(v?.startsWith('/')) a.href=map(v)
  }
  let footer=document.querySelector('footer')
  if(footer){
   const p=document.createElement('p')
   p.textContent='Preview · Block data recorded 29 December 2026 · Token creation and live mining are off'
   footer.append(p)
  }
 })
})()
