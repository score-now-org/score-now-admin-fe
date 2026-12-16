<template>
  <section class="work-section">
    <div class="section-head">
      <h4 class="section-title">중계 멘트</h4>
      <div v-if="!readOnly" class="section-actions">
        <BaseButton
          variant="outline"
          size="sm"
          :class="{ 'highlight-toggle-active': form.highlight }"
          :aria-pressed="form.highlight"
          @click="form.highlight = !form.highlight"
        >
          강조
        </BaseButton>
        <BaseButton variant="outline" size="sm" @click="openHistoryModal">
          중계글 모음
        </BaseButton>
        <BaseButton
          variant="outline"
          size="sm"
          :class="form.recordEnabled ? 'record-toggle-on' : 'record-toggle-off'"
          :aria-pressed="form.recordEnabled"
          @click="form.recordEnabled = !form.recordEnabled"
        >
          기록 저장 {{ form.recordEnabled ? 'ON' : 'OFF' }}
        </BaseButton>
      </div>
    </div>

    <div
      class="current-comment-summary"
      :class="{
        empty: !currentComment,
        highlighted: currentComment?.highlight,
      }"
    >
      <div class="current-comment-meta-row">
        <span class="current-comment-label">최근 멘트</span>
        <BaseBadge v-if="currentComment?.highlight" variant="red">강조</BaseBadge>
      </div>
      <p v-if="currentComment" class="current-comment-message" :title="currentComment.message">
        {{ currentComment.message }}
      </p>
      <p v-else class="current-comment-message muted">
        등록된 멘트가 없습니다.
      </p>
    </div>

    <template v-if="!readOnly">
      <p v-if="currentRefreshError && !historyModalVisible" class="comment-error" role="alert">
        {{ currentRefreshError }}
        <BaseButton variant="outline" size="sm" :disabled="currentRefreshing" @click="refreshCurrentComment">최근 멘트 다시 조회</BaseButton>
      </p>

      <div class="comment-box" :class="{ highlighted: form.highlight }">
        <BaseTextarea
          v-model="form.message"
          class="comment-textarea"
          placeholder="중계 멘트를 입력하세요."
          aria-label="중계 멘트"
          aria-required="true"
          :aria-describedby="shortcutHintId"
          @compositionstart="composing = true"
          @compositionend="composing = false"
          @keydown.enter="handleCommentaryEnter"
          rows="2"
        />
        <div class="comment-tools">
          <input ref="fileInput" type="file" :accept="imageTypes.join(',')" hidden @change="selectImage" />
          <BaseButton
            ref="photoButton"
            type="button"
            variant="outline"
            size="sm"
            :aria-describedby="imageHintId"
            @click="fileInput?.click()"
          >{{ attachment ? '사진 변경' : '사진 추가' }}</BaseButton>
          <span :id="imageHintId" class="upload-summary">JPEG·PNG·WebP 한 장, 최대 5MiB</span>
        </div>
        <div v-if="attachment" class="attachment-preview">
          <img :key="attachment.url" :src="attachment.url" alt="첨부 이미지 미리보기" @error="invalidPreview" />
          <span class="attachment-file">
            <strong :title="attachment.file.name">{{ attachment.file.name }}</strong>
            <span>{{ formatFileSize(attachment.file.size) }}</span>
          </span>
          <BaseButton type="button" variant="outline" size="sm" @click="removeSelectedImage">사진 제거</BaseButton>
        </div>
      </div>

      <p v-if="imageError" class="comment-error" role="alert">{{ imageError }}</p>
      <p v-if="saveError" class="comment-error" role="alert">{{ saveError }}</p>

      <div class="action-row">
        <BaseButton variant="primary" size="sm" :disabled="saving" @click="saveCommentary()">
          {{ saving ? '저장 중…' : '멘트 저장' }}
        </BaseButton>
        <BaseButton variant="warn" size="sm" @click="notifyUnsupportedFeature('푸시 발송')">
          멘트 저장 &amp; 푸시 발송
        </BaseButton>
        <p :id="shortcutHintId" class="comment-shortcut">Enter로 등록 · Shift+Enter로 줄바꿈</p>
      </div>
    </template>
  </section>

  <BaseModal
    v-if="!readOnly"
    v-model="historyModalVisible"
    title="중계글 모음"
    size="lg"
    keyboard
    :return-focus="historyTrigger"
    :close-disabled="deleting"
  >
    <p v-if="deleting" ref="deleteStatus" class="modal-help" role="status" tabindex="-1">중계글을 삭제하는 중입니다.</p>
    <p v-if="deleteError" class="comment-error" role="alert">{{ deleteError }}</p>
    <p v-if="currentRefreshError" class="comment-error" role="alert">
      {{ currentRefreshError }}
      <BaseButton variant="outline" size="sm" :disabled="currentRefreshing || deleting" @click="refreshCurrentComment">최근 멘트 다시 조회</BaseButton>
    </p>
    <p v-if="historyLoading" class="modal-help" role="status">
      중계글 모음을 불러오는 중입니다.
    </p>
    <p v-if="historyError" class="comment-error" role="alert">
      {{ historyError }}
      <BaseButton variant="outline" size="sm" :disabled="historyLoading || deleting" @click="fetchCommentHistory">글 모음 다시 조회</BaseButton>
    </p>
    <ul v-if="commentHistory.length" ref="historyList" class="modal-list">
      <li v-for="comment in commentHistory" :key="comment.id" class="comment-history-item">
        <div class="history-meta">
          <span v-if="comment.time">{{ comment.time }}</span>
          <BaseBadge :variant="comment.highlight ? 'red' : 'gray'">
            {{ comment.highlight ? '강조' : '일반' }}
          </BaseBadge>
          <BaseButton
            v-if="comment.commentaryId"
            variant="danger"
            size="sm"
            data-comment-delete
            :aria-label="`${comment.time ? `${comment.time} ` : ''}중계글 삭제`"
            :disabled="deleting || historyLoading || !!historyError"
            @click="requestDelete(comment, $event)"
          >삭제</BaseButton>
        </div>
        <div class="history-content">
          <img
            v-if="comment.imageUrl"
            class="history-image"
            :src="comment.imageUrl"
            alt="중계 멘트 첨부 이미지"
            loading="lazy"
          />
          <p>{{ comment.message }}</p>
        </div>
      </li>
    </ul>
    <p v-else-if="!historyLoading && !historyError" class="modal-empty">
      중계글 모음에 표시할 멘트가 없습니다.
    </p>
    <template #footer>
      <BaseButton ref="historyCloseButton" variant="outline" autofocus :disabled="deleting" @click="historyModalVisible = false">닫기</BaseButton>
    </template>
  </BaseModal>

  <AdminConfirmModal
    v-if="!readOnly"
    :model-value="!!deleteTarget"
    title="중계글 삭제"
    message="선택한 중계글을 삭제할까요?"
    confirm-label="삭제"
    confirm-variant="danger"
    :return-focus="deleteTrigger"
    @cancel="deleteTarget = null"
    @confirm="confirmDelete"
  />
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, watch } from 'vue'
import BaseModal from '@/components/common/BaseModal.vue'
import AdminConfirmModal from '@/components/admin/AdminConfirmModal.vue'
import { createMatchCommentary, deleteMatchCommentary, getMatchCommentaries } from '@/api/match'

const props = defineProps({
  matchId: { type: [Number, String], default: null },
  currentComment: { type: Object, default: null },
  loadCurrentComment: { type: Function, required: true },
  readOnly: Boolean,
})

const emit = defineEmits(['current-change', 'dirty-change', 'busy-change', 'modal-change'])

const form = ref(defaultForm())
const persistedForm = ref(defaultForm())
const saving = ref(false)
const saveError = ref('')
const imageTypes = ['image/jpeg', 'image/png', 'image/webp']
const maxImageSize = 5 * 1024 * 1024
const fileSizeFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })
const fileInput = ref(null)
const photoButton = ref(null)
const attachment = shallowRef(null)
const imageError = ref('')
const imageHintId = useId()
const historyModalVisible = ref(false)
const historyTrigger = shallowRef(null)
const historyLoading = ref(false)
const historyError = ref('')
const commentHistory = ref([])
const historyList = ref(null)
const historyCloseButton = ref(null)
const deleteTarget = ref(null)
const deleteTrigger = shallowRef(null)
const deleteStatus = ref(null)
const deleting = ref(false)
const deleteError = ref('')
const currentRefreshing = ref(false)
const currentRefreshError = ref('')
const shortcutHintId = useId()
let composing = false
let historyRequestId = 0
let matchGeneration = 0

const hasUnsavedChanges = computed(() => (
  !!attachment.value || JSON.stringify(form.value) !== JSON.stringify(persistedForm.value)
))

watch(hasUnsavedChanges, (value) => emit('dirty-change', value), { immediate: true })
watch(() => saving.value || deleting.value || currentRefreshing.value, (value) => emit('busy-change', value), { immediate: true })
watch(historyModalVisible, (value) => emit('modal-change', value), { immediate: true })
watch(() => props.matchId, resetState, { immediate: true })

onBeforeUnmount(() => {
  historyRequestId += 1
  matchGeneration += 1
  removeImage()
})

function defaultForm() {
  return {
    highlight: false,
    recordEnabled: true,
    message: '',
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function resetDraft() {
  form.value = defaultForm()
  persistedForm.value = clone(form.value)
  removeImage()
  saveError.value = ''
  currentRefreshError.value = ''
  composing = false
}

function resetState() {
  historyRequestId += 1
  matchGeneration += 1
  resetDraft()
  saving.value = false
  historyModalVisible.value = false
  historyLoading.value = false
  historyError.value = ''
  commentHistory.value = []
  deleteTarget.value = null
  deleteTrigger.value = null
  deleting.value = false
  deleteError.value = ''
  currentRefreshing.value = false
}

function selectImage(event) {
  const [file] = event.target.files
  event.target.value = ''
  if (!file || saving.value) return
  if (!imageTypes.includes(file.type) || file.size > maxImageSize) {
    imageError.value = 'JPEG, PNG 또는 WebP 이미지를 5MiB 이하로 선택해 주세요.'
    return
  }

  removeImage()
  attachment.value = { file, url: URL.createObjectURL(file) }
}

function removeImage() {
  if (attachment.value) URL.revokeObjectURL(attachment.value.url)
  attachment.value = null
  imageError.value = ''
}

function removeSelectedImage() {
  removeImage()
  photoButton.value?.$el.focus({ preventScroll: true })
}

function invalidPreview(event) {
  if (event.currentTarget.src !== attachment.value?.url) return
  removeImage()
  imageError.value = '이미지를 열 수 없습니다. 다른 파일을 선택해 주세요.'
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${fileSizeFormat.format(bytes / 1024)} KiB`
  return `${fileSizeFormat.format(bytes / (1024 * 1024))} MiB`
}

function handleCommentaryEnter(event) {
  event.stopPropagation()
  if (composing || event.isComposing || event.keyCode === 229) return
  if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return
  event.preventDefault()
  if (!event.repeat) saveCommentary(event.currentTarget)
}

async function saveCommentary(input = null) {
  if (saving.value || historyModalVisible.value || currentRefreshing.value || composing) return

  const matchId = props.matchId
  if (!matchId) {
    saveError.value = '경기 정보를 확인할 수 없습니다.'
    return
  }
  const content = form.value.message.trim()
  if (!content) {
    saveError.value = '중계 멘트를 입력해 주세요.'
    return
  }
  const requestPayload = {
    content,
    recordEnabled: form.value.recordEnabled,
    highlighted: form.value.highlight,
  }

  const generation = matchGeneration
  saving.value = true
  saveError.value = ''
  try {
    const response = await createMatchCommentary(matchId, { ...requestPayload, image: attachment.value?.file })
    if (generation !== matchGeneration) return
    const savedComment = normalizeSavedCommentary(response, requestPayload)

    emit('current-change', savedComment)
    currentRefreshError.value = ''
    form.value.message = ''
    removeImage()
    persistedForm.value = clone(form.value)
  } catch (error) {
    if (generation === matchGeneration) {
      console.error('중계 멘트 저장에 실패했습니다.', error)
      saveError.value = extractApiErrorMessage(error, '중계 멘트를 저장하지 못했습니다.')
    }
  } finally {
    if (generation === matchGeneration) {
      saving.value = false
      if (input) {
        // 저장 중 상위 fieldset이 비활성화되면 입력 포커스가 풀릴 수 있다.
        await nextTick()
        if (input.isConnected && document.activeElement === document.body) {
          input.focus({ preventScroll: true })
        }
      }
    }
  }
}

async function openHistoryModal(event) {
  if (saving.value || deleting.value || currentRefreshing.value) return
  deleteError.value = ''
  historyTrigger.value = event.currentTarget
  historyModalVisible.value = true
  await fetchCommentHistory()
}

function requestDelete(comment, event) {
  if (deleting.value || historyLoading.value || historyError.value || deleteTarget.value || !comment.commentaryId) return
  deleteError.value = ''
  deleteTrigger.value = event.currentTarget
  deleteTarget.value = comment
}

async function confirmDelete() {
  const target = deleteTarget.value
  if (!target || deleting.value || !props.matchId) return

  const generation = matchGeneration
  const index = commentHistory.value.filter((comment) => comment.commentaryId).indexOf(target)
  deleteTarget.value = null
  deleting.value = true
  try {
    await nextTick()
    if (generation !== matchGeneration) return
    deleteStatus.value?.focus({ preventScroll: true })
    await deleteMatchCommentary(props.matchId, target.commentaryId)
    if (generation !== matchGeneration) return
    commentHistory.value = commentHistory.value.filter((comment) => comment.commentaryId !== target.commentaryId)
    await Promise.all([fetchCommentHistory(), refreshCurrentComment()])
  } catch (error) {
    if (generation === matchGeneration) {
      deleteError.value = `${extractApiErrorMessage(error, '중계글을 삭제하지 못했습니다.')} 삭제 버튼으로 다시 시도할 수 있습니다.`
    }
  } finally {
    if (generation === matchGeneration) {
      deleting.value = false
      await nextTick()
      if (generation === matchGeneration && historyModalVisible.value) {
        const buttons = historyList.value?.querySelectorAll('[data-comment-delete]:not(:disabled)')
        const focusTarget = buttons?.[index] || buttons?.[index - 1] || historyCloseButton.value?.$el
        focusTarget?.focus({ preventScroll: true })
      }
    }
  }
}

async function fetchCommentHistory() {
  if (!props.matchId || historyLoading.value) return

  const requestId = historyRequestId + 1
  historyRequestId = requestId
  historyError.value = ''
  historyLoading.value = true

  try {
    const comments = await getMatchCommentaries(props.matchId)
    if (requestId !== historyRequestId) return
    commentHistory.value = normalizeCommentaries(comments)
  } catch (error) {
    if (requestId !== historyRequestId) return
    console.error('중계글 모음 조회에 실패했습니다.', error)
    historyError.value = `중계글 모음 조회 실패. ${extractApiErrorMessage(error, '다시 조회해 주세요.')}`
  } finally {
    if (requestId === historyRequestId) historyLoading.value = false
  }
}

async function refreshCurrentComment() {
  if (!props.matchId || currentRefreshing.value) return
  const generation = matchGeneration
  currentRefreshing.value = true
  try {
    const comment = await props.loadCurrentComment(props.matchId)
    if (generation !== matchGeneration) return
    emit('current-change', comment)
    currentRefreshError.value = ''
  } catch (error) {
    if (generation === matchGeneration) {
      currentRefreshError.value = `최근 멘트 조회 실패. ${extractApiErrorMessage(error, '다시 조회해 주세요.')}`
    }
  } finally {
    if (generation === matchGeneration) currentRefreshing.value = false
  }
}

function normalizeSavedCommentary(commentary = {}, fallback = {}) {
  const content = commentary?.content
    || commentary?.commentary
    || commentary?.currentCommentary
    || fallback.content

  return {
    message: content,
    highlight: commentary?.highlighted ?? commentary?.highlight ?? fallback.highlighted ?? false,
  }
}

function normalizeCommentaries(comments) {
  return (Array.isArray(comments) ? comments : []).map((comment, index) => ({
    id: comment.commentaryId || `${comment.createdAt || 'comment'}-${index}`,
    commentaryId: comment.commentaryId,
    time: formatHistoryDateTime(comment.createdAt),
    message: comment.content || '',
    imageUrl: comment.imageUrl,
    highlight: Boolean(comment.highlighted),
  }))
}

function formatHistoryDateTime(value) {
  if (!value) return ''
  return String(value).replace('T', ' ').slice(0, 16)
}

function extractApiErrorMessage(error, fallbackMessage) {
  const responseData = error?.response?.data
  return toErrorMessage(responseData?.message)
    || toErrorMessage(responseData?.error?.message)
    || toErrorMessage(responseData?.error?.details)
    || toErrorMessage(responseData?.error)
    || toErrorMessage(error?.message)
    || fallbackMessage
}

function toErrorMessage(value) {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(toErrorMessage).filter(Boolean).join('\n')
  if (typeof value === 'object') return Object.values(value).map(toErrorMessage).filter(Boolean).join('\n')
  return String(value)
}

function notifyUnsupportedFeature(featureName) {
  alert(`${featureName} 기능은 아직 지원하지 않습니다.`)
}

defineExpose({ resetDraft })
</script>

<style scoped>
.section-head {
  flex-wrap: wrap;
  align-items: center;
}

.section-title { margin: 0; }

.section-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--admin-action-gap);
}

.comment-box {
  background: var(--admin-color-surface-subtle);
  border: 1px solid var(--admin-color-control-border);
  border-radius: var(--admin-control-radius);
}

.comment-box.highlighted {
  background: #fff7ed;
  border-color: #fb923c;
}

:deep(.base-btn.highlight-toggle-active) {
  color: #9a3412;
  background: #ffedd5;
  border: 1px solid #fb923c;
  font-weight: 700;
}

:deep(.base-btn.highlight-toggle-active:hover:not(.disabled)) {
  background: #fed7aa;
}

:deep(.base-btn.record-toggle-on) {
  color: #18734b;
  background: #eaf8f1;
  border-color: #bfe7d2;
  font-weight: 700;
}

:deep(.base-btn.record-toggle-on:hover:not(.disabled)) {
  background: #ddf3e8;
}

:deep(.base-btn.record-toggle-off) {
  color: #5f6878;
  background: #eef1f5;
  border-color: #dce2eb;
  font-weight: 700;
}

:deep(.base-btn.record-toggle-off:hover:not(.disabled)) {
  background: #e4e8ee;
}

:deep(.base-textarea.comment-textarea) {
  display: block;
  width: 100%;
  min-height: 48px;
  box-sizing: border-box;
  padding: 5px 8px;
  color: #232323;
  font-family: inherit;
  font-size: var(--admin-font-size-description);
  line-height: 1.4;
  resize: vertical;
  background: transparent;
  border: none;
  outline: none;
}

:deep(.base-textarea.comment-textarea:focus) {
  background: transparent;
  border-color: transparent;
  box-shadow: none;
}

.comment-box:focus-within {
  border-color: #fb923c;
  box-shadow: 0 0 0 2px rgb(251 146 60 / 16%);
}

.comment-tools {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 3px 6px;
  border-top: 1px solid var(--admin-color-divider);
}

.upload-summary {
  color: var(--admin-color-text-subtle);
  font-size: var(--admin-font-size-label);
}

.attachment-preview {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-top: 1px solid var(--admin-color-divider);
}

.attachment-preview img,
.history-image {
  width: 52px;
  height: 42px;
  object-fit: contain;
  border-radius: var(--admin-control-radius);
}

.attachment-file {
  display: grid;
  min-width: 0;
  flex: 1 1 100px;
  color: var(--admin-color-text-label);
}

.attachment-file strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.current-comment-summary {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 6px;
  padding: 4px 8px;
  background: var(--admin-color-table-heading-surface);
  border: 1px solid var(--admin-color-border);
  border-radius: var(--admin-control-radius);
}

.current-comment-summary.highlighted {
  background: #fff7ed;
  border-color: #fed7aa;
}

.current-comment-summary.empty {
  background: var(--admin-color-surface-subtle);
}

.current-comment-meta-row {
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: 6px;
}

.current-comment-label {
  flex: 0 0 auto;
  color: var(--admin-color-text-label);
  font-size: 11px;
  font-weight: 800;
}

.current-comment-message {
  display: -webkit-box;
  overflow: hidden;
  width: 100%;
  margin: 0;
  color: var(--admin-color-text-label);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.current-comment-message.muted,
.upload-summary,
.modal-empty,
.history-meta {
  color: var(--admin-color-text-subtle);
}

.current-comment-message.muted {
  font-weight: 500;
}

.comment-error {
  margin: 8px 0 0;
  color: #dc2626;
  font-size: 11px;
}

.comment-shortcut {
  align-self: center;
  margin: 0;
  color: var(--admin-color-text-muted);
  font-size: var(--admin-font-size-label);
}

.modal-list {
  display: grid;
  gap: 8px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}

.history-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.history-meta button { margin-inline-start: auto; }

.comment-history-item {
  padding: 10px;
  border: 1px solid var(--admin-color-border);
  border-radius: var(--admin-control-radius);
}

.history-content {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 8px 0 0;
}

.history-content p {
  min-width: 0;
  flex: 1;
  margin: 0;
  color: var(--admin-color-text-label);
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.history-image {
  flex: 0 0 auto;
}

.modal-empty {
  margin: 0;
  padding: 28px 0;
  font-size: 12px;
  text-align: center;
}

@container match-broadcast (max-width: 400px) {
  .section-actions {
    justify-content: flex-start;
  }
}
</style>
