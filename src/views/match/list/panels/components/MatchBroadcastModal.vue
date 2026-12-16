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
    <MatchBroadcastContent>
      <slot />
    </MatchBroadcastContent>
  </BaseModal>
</template>

<script setup>
import BaseModal from '@/components/common/BaseModal.vue'
import MatchBroadcastContent from './MatchBroadcastContent.vue'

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
.league-caption {
  margin: 0 0 3px;
  color: var(--admin-color-text-muted);
  font-size: var(--admin-font-size-label);
  font-weight: 600;
}
</style>
