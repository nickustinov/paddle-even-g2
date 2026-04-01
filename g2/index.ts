import { createPaddleActions } from './main'
import type { AppModule } from '../_shared/app-types'

export const app: AppModule = {
  id: 'paddle',
  name: 'Paddle',
  pageTitle: 'Paddle',
  autoConnect: true,
  initialStatus: 'Paddle ready',
  createActions: createPaddleActions,
}

export default app
