import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
// Load the React Flow styles before the site styles so the theme overrides them.
import '@xyflow/react/dist/style.css'
import './fonts'
import './styles.css'
import { routes } from './routes'

const router = createHashRouter(routes)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
