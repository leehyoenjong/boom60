if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(() => {
      console.warn('오프라인 저장을 사용할 수 없습니다. 온라인으로 게임을 계속합니다.')
    })
  },{once:true})
}
