import { Navigate } from 'react-router'
import type { RouteObject } from 'react-router'

// Each page loads lazily, so the home page does not download React Flow and ELK.
export const routes: RouteObject[] = [
  {
    path: '/',
    lazy: async () => ({ Component: (await import('./About')).About }),
  },
  {
    path: '/graph',
    lazy: async () => {
      const [{ ReactFlowProvider }, { GraphPage }] = await Promise.all([import('@xyflow/react'), import('./GraphPage')])
      return {
        Component: () => (
          <ReactFlowProvider>
            <GraphPage />
          </ReactFlowProvider>
        ),
      }
    },
  },
  {
    path: '/suggest',
    lazy: async () => ({ Component: (await import('./SuggestPage')).SuggestPage }),
  },
  {
    path: '/about',
    lazy: async () => ({ Component: (await import('./AboutPage')).AboutPage }),
  },
  { path: '*', element: <Navigate to="/" replace /> },
]
