import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ReactFlowProvider } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Atlas } from './Atlas'
import './fonts'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ReactFlowProvider>
      <Atlas />
    </ReactFlowProvider>
  </StrictMode>,
)
