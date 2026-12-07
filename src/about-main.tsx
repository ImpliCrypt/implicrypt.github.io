import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { About } from './About'
import './fonts'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <About />
  </StrictMode>,
)
