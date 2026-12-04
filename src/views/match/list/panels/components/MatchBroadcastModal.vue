<template>
  <BaseModal
    :model-value="true"
    :title="title"
    width="var(--admin-broadcast-modal-width)"
    keyboard
    :return-focus="returnFocus"
    :close-disabled="busy"
    @update:model-value="(_visible, event) => $emit('close', event)"
  >
    <template #header-caption>
      <p class="league-caption">{{ league }}</p>
    </template>
    <template #header-actions>
      <BaseButton
        variant="outline"
        size="sm"
        :disabled="!chatAvailable || busy"
        :title="!chatAvailable ? '채팅 기능은 준비 중입니다.' : undefined"
        @click="$emit('chat')"
      >채팅 보기</BaseButton>
      <BaseButton variant="outline" size="sm" :disabled="busy" @click="$emit('refresh', $event)">
        {{ refreshing ? '조회 중…' : '새로고침' }}
      </BaseButton>
    </template>
    <div class="broadcast-content">
      <slot />
    </div>
  </BaseModal>
</template>

<script setup>
import BaseModal from '@/components/common/BaseModal.vue'

defineProps({
  title: { type: String, required: true },
  league: { type: [String, Number], required: true },
  returnFocus: { type: Object, default: null },
  busy: Boolean,
  refreshing: Boolean,
  chatAvailable: Boolean,
})

defineEmits(['close', 'refresh', 'chat'])
</script>

<style scoped>
.broadcast-content {
  container: match-broadcast / inline-size;
}

:where(.broadcast-content) :deep(:where(.work-section)) {
  min-width: 0;
  margin: 0;
  padding: 8px 0;
  border-bottom: 1px solid var(--admin-color-divider);
}

:where(.broadcast-content) :deep(:where(.section-head)) {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 4px 8px;
  margin-bottom: 6px;
}

:where(.broadcast-content) :deep(:where(.section-title)) {
  margin: 0 0 2px;
  color: var(--admin-color-text-title);
  font-size: 13px;
  font-weight: 700;
}

:where(.broadcast-content) :deep(:where(.section-desc)) {
  margin: 0;
  color: var(--admin-color-text-subtle);
  font-size: var(--admin-font-size-label);
  line-height: 1.35;
}

:where(.broadcast-content) :deep(:where(.action-row)) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 6px;
}

.league-caption {
  margin: 0 0 3px;
  color: var(--admin-color-text-muted);
  font-size: var(--admin-font-size-label);
  font-weight: 600;
}
</style>
