import { Navigate } from 'react-router'
import type { RouteObject } from 'react-router'

// Each page loads lazily, so the home page does not download React Flow and Dagre.
export const routes: RouteObject[] = [
  {
    path: '/',
    lazy: async () => ({ Component: (await import('./About')).About }),
  },
  {
    path: '/atlas',
    lazy: async () => {
      const [{ ReactFlowProvider }, { Atlas }] = await Promise.all([import('@xyflow/react'), import('./Atlas')])
      return {
        Component: () => (
          <ReactFlowProvider>
            <Atlas />
          </ReactFlowProvider>
        ),
      }
    },
  },
  // The About page used to live here, so keep old links working.
  { path: '/about', element: <Navigate to="/" replace /> },
  { path: '*', element: <Navigate to="/" replace /> },
]
