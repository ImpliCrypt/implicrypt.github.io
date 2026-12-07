import { Navigate } from 'react-router'
import type { RouteObject } from 'react-router'

// Each page loads lazily, so the About page does not download React Flow and Dagre.
export const routes: RouteObject[] = [
  {
    path: '/',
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
  {
    path: '/about',
    lazy: async () => ({ Component: (await import('./About')).About }),
  },
  { path: '*', element: <Navigate to="/" replace /> },
]
