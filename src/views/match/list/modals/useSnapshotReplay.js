import { ref, shallowRef } from 'vue'
import { applyEventViewSnapshot } from '../../../../api/match.js'

const uncertainResult = {
  outcome: 'uncertain',
  reason: '스냅샷 적용 결과를 확인하지 못했습니다. 현재 경기 상세를 다시 확인해 주세요.',
}

export function useSnapshotReplay(matchId, fetchDetail, publishMatchUpdate = () => {}) {
  const detail = shallowRef(null)
  const detailLoading = ref(false)
  const detailError = ref('')
  const applying = ref(false)
  const result = shallowRef(null)
  const requiresDetail = ref(false)
  let disposed = false

  async function loadDetail() {
    if (disposed || detailLoading.value) return
    detailLoading.value = true
    detailError.value = ''
    try {
      const response = await fetchDetail(matchId)
      if (disposed) return
      if (typeof response?.statusCode !== 'string' || !response.statusCode) throw new Error('경기 상태 누락')
      detail.value = response
      if (requiresDetail.value && result.value?.outcome === 'applied') {
        result.value = { ...result.value, after: matchState(response) }
        publishMatchUpdate({ matchId, patch: matchState(response) })
      }
      requiresDetail.value = false
    } catch {
      if (!disposed) {
        detailError.value = requiresDetail.value && result.value?.outcome === 'applied'
          ? '스냅샷은 적용됐지만 최신 경기 상세를 불러오지 못했습니다.'
          : '경기 상세를 불러오지 못했습니다.'
      }
    } finally {
      if (!disposed) detailLoading.value = false
    }
  }

  function canApply(snapshot, inputPending = false) {
    return !disposed && Boolean(snapshot) && !inputPending && !applying.value && !detailLoading.value
      && result.value?.outcome !== 'unavailable' && !requiresDetail.value && !detailError.value
      && detail.value?.statusCode === 'IN_PLAY'
  }

  async function apply(snapshot, inputPending = false) {
    if (!canApply(snapshot, inputPending)) return

    applying.value = true
    result.value = null
    const before = matchState(detail.value)
    try {
      let response
      try {
        response = await applyEventViewSnapshot(matchId, snapshot)
        const matchesRequest = String(response?.matchId) === String(matchId)
          && response.eventId === snapshot.eventId && response.snapshotId === snapshot.snapshotId
        if (!matchesRequest || !['applied', 'skipped'].includes(response.outcome)) response = uncertainResult
      } catch (error) {
        response = applyFailure(error)
      }
      if (disposed) return
      result.value = { ...response, before }
      if (['applied', 'skipped', 'uncertain'].includes(response.outcome)) {
        requiresDetail.value = true
        detail.value = null
      }
      if (response.outcome === 'applied' || response.outcome === 'skipped') await loadDetail()
    } finally {
      if (!disposed) applying.value = false
    }
  }

  function dispose() {
    disposed = true
  }

  return { detail, detailLoading, detailError, applying, result, requiresDetail, loadDetail, canApply, apply, dispose }
}

function applyFailure(error) {
  const { status, data } = error?.response ?? {}
  const code = data?.error?.code
  if ((status === 404 && !['M001', 'MD001'].includes(code)) || status === 405) {
    return {
      outcome: 'unavailable',
      reason: '이 환경에서 스냅샷 적용 경로를 사용할 수 없습니다. 개발 서버의 활성화 설정을 확인해 주세요.',
    }
  }
  if (status >= 400 && status < 500 && status !== 408) {
    return {
      outcome: 'rejected',
      reason: data?.error?.message || data?.message || '서버가 스냅샷 적용을 거절했습니다.',
    }
  }
  return uncertainResult
}

function matchState(detail) {
  return {
    status: detail.statusCode,
    statusName: detail.statusName || detail.statusOptions?.find((option) => option.value === detail.statusCode)?.label || detail.statusCode,
    homeScore: detail.homeScore ?? null,
    awayScore: detail.awayScore ?? null,
  }
}
