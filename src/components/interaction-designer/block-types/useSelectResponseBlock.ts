import {includes} from 'lodash'
import {IBlock} from '@floip/flow-runner'
import {dispatchBlockTypeAction} from '@/store/flow/block-types/registry'
import {BLOCK_TYPE as SELECT_ONE_BLOCK_TYPE} from '@/store/flow/block-types/MobilePrimitives_SelectOneResponseBlockStore'
import {
  IBlockWithBranchingType, OutputBranchingType,
} from '@/components/interaction-designer/block-editors/BlockOutputBranchingConfig.model'

/**
 * Choice handling shared by the SelectOne and SelectMany blocks. `reflowExitsFromChoices` always runs on the
 * SelectOne store: SelectMany inherited it from SelectOne and its own store does not define it.
 */
export function useSelectResponseBlock(props: {block: IBlock}, blockType: string): {
  handleBranchingTypeChangedToUnified: () => void,
  handleChoiceChanged: () => void,
  reflowExitsWhenSwitchingToBranchingTypeNotUnified: () => void,
} {
  function handleBranchingTypeChangedToUnified(): void {
    dispatchBlockTypeAction(blockType, 'handleBranchingTypeChangedToUnified', {block: props.block})
  }

  function reflowExitsFromChoices(blockId: IBlock['uuid']): void {
    dispatchBlockTypeAction(SELECT_ONE_BLOCK_TYPE, 'reflowExitsFromChoices', {blockId})
  }

  function handleChoiceChanged(): void {
    const {
      uuid: blockId,
      vendor_metadata: {floip: {ui_metadata: {branching_type}}},
    } = props.block as unknown as IBlockWithBranchingType

    const {EXIT_PER_CHOICE, UNIFIED, ADVANCED} = OutputBranchingType

    if (branching_type === UNIFIED) {
      handleBranchingTypeChangedToUnified()
    } else if (branching_type === ADVANCED) {
      reflowExitsFromChoices(blockId)
    } else if (branching_type === EXIT_PER_CHOICE) {
      reflowExitsFromChoices(blockId)
    } else {
      console.error('handleChoiceChanged', `cannot handle branching type ${branching_type}`)
    }
  }

  function reflowExitsWhenSwitchingToBranchingTypeNotUnified(): void {
    const {uuid: blockId, vendor_metadata: metadata} = props.block as unknown as IBlockWithBranchingType
    const {EXIT_PER_CHOICE, ADVANCED} = OutputBranchingType
    const isEnteringChoiceOrAdvancedBranchingType = includes([EXIT_PER_CHOICE, ADVANCED], metadata.floip.ui_metadata.branching_type)

    if (!isEnteringChoiceOrAdvancedBranchingType) {
      handleBranchingTypeChangedToUnified()
      return
    }

    reflowExitsFromChoices(blockId)
  }

  return {handleBranchingTypeChangedToUnified, handleChoiceChanged, reflowExitsWhenSwitchingToBranchingTypeNotUnified}
}
