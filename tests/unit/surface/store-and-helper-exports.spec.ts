import * as store from '@/store'
import * as builder from '@/store/builder'
import * as validation from '@/store/validation'
import * as blockTypes from '@/store/flow/block-types'
import * as resourceHelpers from '@/store/flow/utils/resourceHelpers'
import * as blockLabelHelpers from '@/store/flow/utils/blockLabelHelpers'
import appConfig from '@/app.config.json'
import builderConfig from '@/builder.config.json'
import defaultLocalisations from '@/assets/messages.json'
import {CONSUMED_STORE_AND_HELPER_NAMES} from './consumed-names'

const surface: Record<string, unknown> = {
  ...store,
  ...builder,
  ...validation,
  ...blockTypes,
  ...resourceHelpers,
  ...blockLabelHelpers,
  appConfig,
  builderConfig,
  defaultLocalisations,
  flowBuilderStore: store.default,
}

describe('store and helper exports consumed by voto5', () => {
  CONSUMED_STORE_AND_HELPER_NAMES.forEach((name) => {
    it(`exports ${name}`, () => {
      expect(surface[name]).toBeDefined()
    })
  })

  it('exposes every core store module under flowBuilderStore.modules', () => {
    expect(Object.keys((surface.flowBuilderStore as any).modules).sort())
      .toEqual(['audio', 'builder', 'clipboard', 'flow', 'trees', 'undoRedo', 'validation'])
  })

  it('exposes the block-type store actions consumers override', () => {
    const actionNames = Object.keys((blockTypes.BaseBlockStore as any).actions).sort()
    expect(actionNames).toEqual([
      'createWith',
      'handleBranchingTypeChangedToUnified',
      'initiateExtraVendorConfig',
      'initiateExtraVendorExitMetadata',
      'maybeHandleAnotherBlockChange',
      'validate',
      'validateBlockWithCustomJsonSchema',
      'validateWithProgrammaticLogic',
    ])
    expect(typeof (blockTypes.BaseBlockStore as any).getters.primaryExitTest).toBe('function')
  })
})
