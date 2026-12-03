// everything frequency hands the platform, loaded only when someone opens the game

import type { GameBundle } from '../../platform/types'
import { frequency } from './module'
import RulesPage from './ui/RulesPage'
import Screen from './ui/Screen'
import Setup from './ui/Setup'

const bundle: GameBundle = { module: frequency, Setup, Screen, RulesPage }
export default bundle
