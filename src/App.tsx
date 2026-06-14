import { MonsterBrowserPage } from './components/monster-browser/MonsterBrowserPage'
import { SpineBrowserPage } from './components/spine-browser/SpineBrowserPage'
import { useHashRoute } from './hooks/useHashRoute'
import './styles/preview.css'

function App() {
  const route = useHashRoute()

  if (route === 'monster-browser') {
    return <MonsterBrowserPage />
  }

  return <SpineBrowserPage />
}

export default App
