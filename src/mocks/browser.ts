import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'
import { applyUrlControls } from './scenario'

applyUrlControls()

export const worker = setupWorker(...handlers)
