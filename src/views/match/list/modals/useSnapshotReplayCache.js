import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { parseReplaySnapshot } from './snapshotReplayInput.js'
import { listReplaySnapshots, listReplaySources, readReplaySnapshot, saveReplaySnapshot } from './snapshotReplayCache.js'

const readFailure = '브라우저에 보관한 스냅샷을 불러오지 못했습니다.'

export function useSnapshotReplayCache() {
  const input = ref('')
  const inputError = ref('')
  const candidate = shallowRef(null)
  const inputPending = ref(false)
  const sourceId = ref('')
  const sources = ref([])
  const rows = ref([])
  const loadingCache = ref(false)
  const cacheReadError = ref('')
  const cacheWriteWarning = ref('')
  let inputRevision = 0
  let listRevision = 0

  onMounted(refreshCache)
  onBeforeUnmount(() => {
    inputRevision++
    listRevision++
  })

  async function refreshCache() {
    const revision = ++listRevision
    const eventId = sourceId.value
    loadingCache.value = true
    cacheReadError.value = ''
    const [sourceResult, rowResult] = await Promise.allSettled([
      listReplaySources(),
      eventId ? listReplaySnapshots(eventId) : Promise.resolve([]),
    ])
    if (revision !== listRevision) return

    if (sourceResult.status === 'fulfilled') sources.value = sourceResult.value
    if (rowResult.status === 'fulfilled') rows.value = rowResult.value
    if (sourceResult.status === 'rejected' || rowResult.status === 'rejected') cacheReadError.value = readFailure
    loadingCache.value = false
  }

  function resetInput(value) {
    input.value = value
    inputError.value = ''
    candidate.value = null
    cacheWriteWarning.value = ''
    inputPending.value = false
    return ++inputRevision
  }

  async function changeInput(value) {
    const revision = resetInput(value)
    if (!value.trim()) return

    let snapshot
    try {
      snapshot = parseReplaySnapshot(value)
    } catch (error) {
      inputError.value = error.message
      return
    }

    inputPending.value = true
    try {
      const outcome = await saveReplaySnapshot(snapshot)
      if (revision !== inputRevision) return

      if (outcome === 'conflict') {
        inputError.value = '같은 원본 경기와 스냅샷 ID에 다른 내용이 보관되어 있습니다. 목록에서 기존 스냅샷을 선택해 주세요.'
      } else {
        candidate.value = snapshot
      }
      if (sourceId.value !== snapshot.eventId) rows.value = []
      sourceId.value = snapshot.eventId
      void refreshCache()
    } catch {
      if (revision !== inputRevision) return
      cacheWriteWarning.value = '재사용할 스냅샷을 브라우저에 보관하지 못했습니다. 현재 입력은 이 경기에서 적용할 수 있습니다.'
      candidate.value = snapshot
    } finally {
      if (revision === inputRevision) inputPending.value = false
    }
  }

  function selectSource(eventId) {
    if (eventId === sourceId.value) return
    resetInput('')
    rows.value = []
    sourceId.value = eventId
    void refreshCache()
  }

  async function selectSnapshot({ eventId, snapshotId }) {
    const revision = ++inputRevision
    inputPending.value = true
    cacheReadError.value = ''
    try {
      const snapshot = await readReplaySnapshot(eventId, snapshotId)
      if (!snapshot) throw new Error(readFailure)
      if (revision !== inputRevision) return
      resetInput(JSON.stringify(snapshot, null, 2))
      candidate.value = snapshot
    } catch {
      if (revision === inputRevision) cacheReadError.value = readFailure
    } finally {
      if (revision === inputRevision) inputPending.value = false
    }
  }

  return {
    input, inputError, candidate, inputPending, sourceId, sources, rows, loadingCache,
    cacheReadError, cacheWriteWarning, changeInput, selectSource, selectSnapshot, refreshCache,
  }
}
