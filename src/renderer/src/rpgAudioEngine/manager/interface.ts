import { GroupID } from 'src/apis/audio/types/groups'

export interface IRpgAudioManager {
  play(groupID: GroupID): Promise<void>
  stop(groupID: GroupID): Promise<void>
  playingGroups(): GroupID[]
}
