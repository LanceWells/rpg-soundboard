import type {
  AvatarsState,
  Character,
  CreateCharacterRequest,
  DeleteCharacterRequest,
  MicSettings,
  RenameCharacterRequest,
  SetCharacterImageRequest
} from './types'

/**
 * The renderer-facing view of `avatarsApi`, exposed on `window.avatars` by the preload
 * `contextBridge`. Only present in the app's own window: an overlay loaded in OBS has no preload.
 */
export interface IAvatarsRendererApi {
  GetAll(): Promise<AvatarsState>
  Create(request: CreateCharacterRequest): Promise<Character>
  Rename(request: RenameCharacterRequest): Promise<Character>
  Delete(request: DeleteCharacterRequest): Promise<void>
  SetImage(request: SetCharacterImageRequest): Promise<Character>
  SetMic(mic: MicSettings): Promise<MicSettings>
  /**
   * Tells the overlays whether the user is talking.
   */
  SetTalking(talking: boolean): void
  /**
   * Copies text (an overlay URL) to the clipboard.
   */
  CopyText(text: string): Promise<void>
  /**
   * Where the avatar server listens, e.g. `http://127.0.0.1:7777`.
   */
  ServerOrigin: string
}
