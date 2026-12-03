// everything master master hands the platform, loaded only when someone opens the game

import type { GameBundle } from '../../platform/types'
import { masterMaster } from './module'
import Phone from './ui/Phone'
import RulesPage from './ui/RulesPage'
import Setup from './ui/Setup'

const bundle: GameBundle = { module: masterMaster, Setup, Screen: Phone, RulesPage }
export default bundle
