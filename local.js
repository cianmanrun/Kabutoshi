(() => {
 const root = new URL('./', document.currentScript.src)
 const map = path => {

  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return path
  if(root.pathname === '/') return path
  let [file, hash] = path.split('#')
  if (/^\/s\/[0-9a-f]{14}$/.test(file)) return new URL('s/detail.html?id='+file.slice(3),root).href
  if (file === '/') file = '/index.html'
  if (/^\/(market|launch|docs|s\/[^/.]+)$/.test(file)) file+='.html'
  if (file.startsWith('/api/')) file+='.json'
  return new URL(file.slice(1),root).href + (hash ? '#'+hash : '')
 }
 window.localBitPath=map
 const nativeFetch=window.fetch.bind(window)
 window.fetch=(url,opt)=>nativeFetch(map(url),opt)
 document.addEventListener('DOMContentLoaded',()=>{
  if(root.pathname!=='/') for (const a of document.links) {
    const v=a.getAttribute('href')
    if(v?.startsWith('/')) a.href=map(v)
  }
  let footer=document.querySelector('footer')
  if(footer && root.pathname!=='/'){
   const p=document.createElement('p')
   p.textContent='Public preview / Live Bitcoin data / Token creation and mining relay offline'
   footer.append(p)
  }
 })
})()
