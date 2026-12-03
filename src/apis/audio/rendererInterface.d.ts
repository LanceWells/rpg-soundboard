import type {
  GetRequest,
  GetResponse,
  GetAllResponse,
  CreateBulkRequest,
  CreateBulkResponse,
  CreateRequest,
  CreateResponse,
  UpdateRequest,
  UpdateResponse,
  DeleteRequest,
  DeleteResponse,
  GetSoundsRequest,
  GetSoundsResponse,
  CreateSequenceRequest,
  CreateSequenceResponse,
  UpdateSequenceRequest,
  UpdateSequenceResponse,
  GetPinnedSearchesRequest,
  GetPinnedSearchesResponse,
  UpdatePinnedSearchesRequest,
  UpdatePinnedSearchesResponse,
  IGroups
} from './types/groups'
import type {
  PreviewSoundRequest,
  PreviewSoundResponse,
  GetCoverArtRequest,
  GetCoverArtResponse,
  GetDurationRequest,
  GetDurationResponse,
  ISounds
} from './types/sounds'
import type {
  GenGroupInputRequest,
  GenGroupInputResponse,
  SearchIconsRequest,
  SearchIconsResponse,
  GetIconRequest,
  GetIconResponse,
  IIcons
} from './types/icons'

/**
 * The renderer-facing view of {@link IGroups}. `window.audio.Groups` is backed by
 * `ipcRenderer.invoke` rather than an in-process call, so every method returns a `Promise`, even
 * the ones that are synchronous in the main-process implementation.
 */
export interface IGroupsRenderer {
  Get(request: GetRequest): Promise<GetResponse>
  GetAll(): Promise<GetAllResponse>
  CreateBulk(request: CreateBulkRequest): Promise<CreateBulkResponse>
  Create(request: CreateRequest): Promise<CreateResponse>
  Update(request: UpdateRequest): Promise<UpdateResponse>
  Delete(request: DeleteRequest): Promise<DeleteResponse>
  GetSounds(request: GetSoundsRequest): Promise<GetSoundsResponse>
  CreateSequence(request: CreateSequenceRequest): Promise<CreateSequenceResponse>
  UpdateSequence(request: UpdateSequenceRequest): Promise<UpdateSequenceResponse>
  GetPinnedSearches(request: GetPinnedSearchesRequest): Promise<GetPinnedSearchesResponse>
  UpdatePinnedSearches(request: UpdatePinnedSearchesRequest): Promise<UpdatePinnedSearchesResponse>
}

/**
 * The renderer-facing view of {@link ISounds}. Already `Promise`-returning in the main-process
 * contract, so this is a direct passthrough.
 */
export interface ISoundsRenderer {
  Preview(request: PreviewSoundRequest): Promise<PreviewSoundResponse>
  GetCoverArt(request: GetCoverArtRequest): Promise<GetCoverArtResponse>
  GetDuration(request: GetDurationRequest): Promise<GetDurationResponse>
}

/**
 * The renderer-facing view of {@link IIcons}.
 */
export interface IIconsRenderer {
  GenGroupInput(request: GenGroupInputRequest): Promise<GenGroupInputResponse>
  Search(request: SearchIconsRequest): Promise<SearchIconsResponse>
  GetIcon(request: GetIconRequest): Promise<GetIconResponse>
}

/**
 * The renderer-facing view of the audio API, exposed on `window.audio` by the preload
 * `contextBridge`. See {@link IGroupsRenderer}, {@link ISoundsRenderer}, {@link IIconsRenderer} for
 * why every method here is `Promise`-returning regardless of its main-process counterpart.
 */
export interface IAudioRendererApi {
  Groups: IGroupsRenderer
  Sounds: ISoundsRenderer
  Icons: IIconsRenderer
}
