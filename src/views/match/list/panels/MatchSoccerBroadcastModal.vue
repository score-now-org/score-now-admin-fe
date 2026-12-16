<template>
  <MatchBroadcastModal
    :title="title"
    :league="match?.leagueName || match?.leagueId || '-'"
    :return-focus="returnFocus"
    :busy="body?.panelBusy"
    :refreshing="body?.refreshing"
    chat-available
    @close="body?.closePanel($event)"
    @refresh="body?.refreshMatch($event)"
    @chat="body?.openChatModal()"
  >
    <MatchSoccerBroadcastBody
      ref="body"
      :match="match"
      @close="$emit('close')"
      @match-updated="$emit('match-updated', $event)"
    />
  </MatchBroadcastModal>
</template>

<script setup>
import { computed, ref } from 'vue'
import MatchBroadcastModal from './components/MatchBroadcastModal.vue'
import MatchSoccerBroadcastBody from './MatchSoccerBroadcastPanel.vue'

const props = defineProps({
  match: { type: Object, default: null },
  returnFocus: { type: Object, default: null },
})

defineEmits(['close', 'match-updated'])

const body = ref(null)
const title = computed(() => `${props.match?.homeTeam?.name || '홈팀'} vs ${props.match?.awayTeam?.name || '원정팀'}`)

defineExpose({ requestSwitch: (work, event) => body.value?.requestSwitch(work, event) })
</script>
