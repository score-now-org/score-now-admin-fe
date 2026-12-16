<template>
  <BaseModal
    :model-value="true"
    title="스냅샷 재현"
    width="var(--admin-broadcast-modal-width)"
    keyboard
    :return-focus="returnFocus"
    :close-disabled="applying"
    @update:model-value="$emit('close')"
  >
    <div class="snapshot-layout">
      <MatchContextSummary :match="match">
        <template #badges>
          <BaseBadge variant="gray">{{ detail?.statusName || detail?.statusCode || (result ? '상세 확인 필요' : match.statusName || match.status || '미설정') }}</BaseBadge>
        </template>
      </MatchContextSummary>

      <section v-if="applying || result" ref="replayFeedback" class="replay-feedback" role="status" tabindex="-1">
        <p v-if="result?.outcome === 'applied'" class="modal-help">
          대상 경기 {{ result.matchId }}에 원본 경기 {{ result.eventId }}의 스냅샷 {{ result.snapshotId }}을 적용했습니다.
        </p>
        <p v-else-if="result?.outcome === 'skipped'" class="modal-help">
          스냅샷 적용을 건너뛰었습니다. {{ result.reason }}
        </p>
        <p v-else-if="applying" class="modal-help">스냅샷을 적용하는 중입니다.</p>
        <p v-else class="modal-error">{{ result.reason }}</p>
        <ul v-if="result?.after && (statusChanged || scoreChanged)" class="replay-comparison">
          <li v-if="statusChanged">경기 상태 {{ result.before.statusName }} → {{ result.after.statusName }}</li>
          <li v-if="scoreChanged">총점 {{ scoreLabel(result.before) }} → {{ scoreLabel(result.after) }}</li>
        </ul>
      </section>
      <p v-if="detail?.statusCode === 'ENDED'" class="modal-help" role="status">
        종료된 경기입니다. 다시 재현하려면 같은 종목·리그·홈팀·원정팀으로 새 수동 경기를 등록하고 상태를 진행 중으로 저장하세요.
        새 경기의 재현 팝업에서 보관한 원본 경기를 선택하면 처음부터 다시 적용할 수 있습니다.
      </p>
      <p v-else-if="detail && detail.statusCode !== 'IN_PLAY'" class="modal-help">진행 중인 경기에서만 적용할 수 있습니다.</p>

      <div class="snapshot-columns">
        <section aria-label="경기 상세" class="snapshot-detail">
          <h3>경기 상세</h3>
          <p v-if="detailLoading" class="modal-help" role="status">경기 상세를 조회하는 중입니다.</p>
          <template v-if="detailError">
            <p class="modal-error" role="alert">{{ detailError }}</p>
            <BaseButton variant="outline" size="sm" @click="loadDetail">상세 다시 조회</BaseButton>
          </template>
          <BaseButton v-else-if="requiresDetail && !detailLoading" variant="outline" size="sm" @click="loadDetail">
            현재 경기 상태 조회
          </BaseButton>
          <MatchBroadcastContent v-if="detail && !detailError">
            <component :is="broadcastPanel" :match="match" :detail="detail" read-only />
          </MatchBroadcastContent>
        </section>
        <div class="snapshot-source">
          <section class="modal-field">
            <label :for="inputId" class="modal-label">Observer JSON</label>
            <BaseTextarea
              :id="inputId"
              :model-value="input"
              :rows="8"
              :disabled="applying"
              :aria-invalid="Boolean(inputError)"
              :aria-describedby="inputError ? inputErrorId : undefined"
              @update:model-value="changeInput"
            />
            <p v-if="inputError" :id="inputErrorId" class="modal-error" role="alert">{{ inputError }}</p>
            <p v-if="cacheWriteWarning" class="modal-error" role="status">{{ cacheWriteWarning }}</p>
            <dl v-if="candidate" class="snapshot-identity" aria-label="적용할 원본">
              <dt>원본 BETS 경기 ID</dt><dd>{{ candidate.eventId }}</dd>
              <dt>스냅샷 ID</dt><dd>{{ candidate.snapshotId }}</dd>
              <dt>수집 시각</dt><dd>{{ formatCaptureTime(candidate.capturedAt) }}</dd>
            </dl>
          </section>
          <AdminTableCard scroll-label="보관한 스냅샷 목록" table-min-width="300px">
            <template #summary>
              <h3>보관한 스냅샷</h3>
              <span>이 브라우저에 저장됩니다.</span>
            </template>
            <template #toolbar-actions>
              <div class="modal-field cache-source-field">
                <label :for="sourceSelectId" class="modal-label">원본 BETS 경기</label>
                <BaseSelect :id="sourceSelectId" :model-value="sourceId" :disabled="applying" @update:model-value="selectSource">
                  <option value="">원본 경기 선택</option>
                  <option v-if="sourceId && !sources.includes(sourceId)" :value="sourceId">{{ sourceId }}</option>
                  <option v-for="eventId in sources" :key="eventId" :value="eventId">{{ eventId }}</option>
                </BaseSelect>
                <BaseButton v-if="cacheReadError" variant="outline" size="sm" :disabled="applying" @click="refreshCache">캐시 다시 조회</BaseButton>
              </div>
            </template>
            <table>
              <thead>
                <tr><th scope="col">스냅샷 ID</th><th scope="col">수집 시각</th><th scope="col" class="cache-action">선택</th></tr>
              </thead>
              <tbody>
                <AdminTableState v-if="loadingCache" type="loading" :colspan="3" title="캐시를 조회하는 중입니다." compact />
                <AdminTableState v-else-if="cacheReadError" type="error" :colspan="3" :title="cacheReadError" compact />
                <AdminTableState
                  v-else-if="!rows.length"
                  :colspan="3"
                  :title="sources.length && !sourceId ? '원본 경기를 선택해 주세요.' : '보관한 스냅샷이 없습니다.'"
                  compact
                />
                <tr v-for="row in loadingCache || cacheReadError ? [] : rows" :key="row.snapshotId">
                  <td class="id-cell cache-snapshot-id">{{ row.snapshotId }}</td>
                  <td>{{ formatCaptureTime(row.capturedAt) }}</td>
                  <td>
                    <BaseButton
                      size="sm"
                      variant="outline"
                      :disabled="applying"
                      :aria-label="`${row.snapshotId} 스냅샷 선택`"
                      :aria-pressed="candidate?.eventId === row.eventId && candidate?.snapshotId === row.snapshotId"
                      @click="selectSnapshot(row)"
                    >{{ candidate?.eventId === row.eventId && candidate?.snapshotId === row.snapshotId ? '선택됨' : '선택' }}</BaseButton>
                  </td>
                </tr>
              </tbody>
            </table>
          </AdminTableCard>
        </div>
      </div>
    </div>

    <template #footer>
      <BaseButton variant="outline" :disabled="applying" @click="$emit('close')">닫기</BaseButton>
      <BaseButton variant="primary" :disabled="!canApply(candidate, inputPending)" @click="apply(candidate, inputPending)">
        {{ applying ? '적용 중' : '스냅샷 적용' }}
      </BaseButton>
    </template>
  </BaseModal>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { getAdminMatchDetail } from '@/api/match'
import { getBaseballMatchDetail } from '@/api/baseballMatch'
import AdminTableCard from '@/components/admin/AdminTableCard.vue'
import AdminTableState from '@/components/admin/AdminTableState.vue'
import MatchContextSummary from './components/MatchContextSummary.vue'
import MatchBroadcastContent from '../panels/components/MatchBroadcastContent.vue'
import MatchSoccerBroadcastPanel from '../panels/MatchSoccerBroadcastPanel.vue'
import MatchBaseballBroadcastPanel from '../panels/MatchBaseballBroadcastPanel.vue'
import { formatCaptureTime } from './snapshotReplayInput.js'
import { useSnapshotReplayCache } from './useSnapshotReplayCache.js'
import { useSnapshotReplay } from './useSnapshotReplay.js'

const props = defineProps({
  match: { type: Object, required: true },
  returnFocus: { type: Object, default: null },
})

const emit = defineEmits(['close', 'match-updated'])

const inputId = useId()
const inputErrorId = useId()
const sourceSelectId = useId()
const replayFeedback = ref(null)
const {
  input, inputError, candidate, inputPending, sourceId, sources, rows, loadingCache,
  cacheReadError, cacheWriteWarning, changeInput, selectSource, selectSnapshot, refreshCache,
} = useSnapshotReplayCache()
const isBaseball = String(props.match.sportCode).trim().toUpperCase() === 'BASEBALL'
const broadcastPanel = isBaseball ? MatchBaseballBroadcastPanel : MatchSoccerBroadcastPanel
const fetchDetail = isBaseball ? getBaseballMatchDetail : getAdminMatchDetail
const { detail, detailLoading, detailError, applying, result, requiresDetail, loadDetail, canApply, apply, dispose } = useSnapshotReplay(
  props.match.id, fetchDetail, (update) => emit('match-updated', update),
)

const statusChanged = computed(() => result.value?.before?.status !== result.value?.after?.status)
const hasScores = (state) => state?.homeScore != null && state.awayScore != null
const scoreChanged = computed(() => {
  const { before, after } = result.value ?? {}
  return hasScores(before) && hasScores(after) && (before.homeScore !== after.homeScore || before.awayScore !== after.awayScore)
})

onMounted(loadDetail)
onBeforeUnmount(dispose)
watch(applying, (busy) => {
  if (busy) replayFeedback.value?.focus({ preventScroll: true })
}, { flush: 'post' })

function scoreLabel(state) {
  return `홈 ${state.homeScore} / 원정 ${state.awayScore}`
}
</script>

<style scoped>
.snapshot-layout {
  display: grid;
  gap: var(--admin-section-margin-bottom);
  container: snapshot-layout / inline-size;
}

.snapshot-columns {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  align-items: start;
  gap: var(--admin-card-padding);
}

.snapshot-detail,
.snapshot-source {
  min-width: 0;
}

.snapshot-source {
  display: grid;
  gap: var(--admin-section-margin-bottom);
}

.snapshot-columns h3 {
  margin: 0;
  color: var(--admin-color-text-body);
  font-size: var(--admin-font-size-description);
  font-weight: 700;
}

.snapshot-identity {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 4px 8px;
  margin: 0;
  color: var(--admin-color-text-body);
  font-size: var(--admin-font-size-label);
}

.snapshot-identity dt {
  font-weight: 700;
}

.snapshot-identity dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.cache-source-field {
  width: 100%;
  min-width: 0;
}

.cache-action {
  width: 80px;
}

.cache-snapshot-id {
  overflow-wrap: anywhere;
}

.replay-feedback {
  overflow-wrap: anywhere;
}

.replay-comparison {
  margin: 4px 0 0;
  padding-left: 18px;
  list-style: disc;
  color: var(--admin-color-text-body);
  font-size: var(--admin-font-size-label);
}

@container snapshot-layout (max-width: 850px) {
  .snapshot-columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
