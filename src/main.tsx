import './index.css'

async function enableMocking() {
  if (import.meta.env.VITE_MOCKS === 'false') return
  const { worker } = await import('./mocks/browser')
  await worker.start({ onUnhandledRequest: 'bypass', quiet: import.meta.env.PROD })
}

// The app is imported only after MSW patches WebSocket: engine.io-client captures globalThis.WebSocket at module load.
enableMocking()
  .then(() => import('./app'))
  .then(({ mount }) => mount(document.getElementById('root')!))
  .catch((error: unknown) => {
    // Mocks are the backend in the demo build; without them the app cannot work, so say so instead of a blank page.
    console.error(error)
    document.getElementById('root')!.innerHTML =
      '<p role="alert" style="padding:2rem">Não foi possível iniciar a aplicação. Verifique se o navegador permite service workers e recarregue a página.</p>'
  })
