<template>
  <div class="tab-bar" role="group" aria-label="회원 분류">
    <button
      v-for="tab in tabs"
      :key="tab"
      type="button"
      class="tab-btn"
      :aria-pressed="activeTab === tab"
      @click="onTabChange(tab)"
    >
      {{ tab }}
    </button>
  </div>

  <MemberSearchFilters v-model:filter="filter" @search="doSearch" @reset="resetFilter" />

  <MemberTable :tab="activeTab" :users="users" :loading="loading" :error="error" :pagination="pagination"
    @detail="openDetailModal" @action="openAction" @change-page="changePage" @change-page-size="changePageSize" />
  <UserDetailModal v-model="detailModal.visible" :userId="detailModal.userId" :initial-tab="detailModal.tab" />
  <MemberActionModal v-model="actionModal.visible" :user-id="actionModal.userId" :action="actionModal.action"
    :member-status="actionModal.status" @completed="fetchUsers" />
</template>

<script setup>
import { ref, onMounted } from 'vue';
import UserDetailModal from "./modals/UserDetailModal.vue";
import MemberSearchFilters from "./MemberSearchFilters.vue";
import MemberTable from "./MemberTable.vue";
import MemberActionModal from "../components/MemberActionModal.vue";
import { useUserMngr } from "./composables/useUserMngr";

const {
  users,
  loading,
  error,
  tabs,
  activeTab,
  filter,
  pagination,
  onTabChange,
  resetFilter,
  doSearch,
  fetchUsers,
  changePage,
  changePageSize,
} = useUserMngr();


// 페이지 진입시 조회 
onMounted(() => {
  fetchUsers();
});

const detailModal = ref({ visible: false, userId: null, tab: 'basic' });
const actionModal = ref({ visible: false, userId: null, action: '' });
function openDetailModal(user, tab = 'basic') {
  detailModal.value = { visible: true, userId: user.memberId, tab };
}
function openAction(user, action) {
  actionModal.value = { visible: true, userId: user.memberId, status: user.status, action };
}
</script>

<style scoped>
/* ── 메인 ── */
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: auto;
}

/* ── 탭 ── */
.tab-bar {
  background: var(--admin-color-surface);
  border-bottom: 1px solid var(--admin-color-border);
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  padding: 8px 12px 0;
  gap: 4px;
}
.tab-btn {
  padding: 6px 16px;
  font-size: var(--admin-font-size-description);
  border: 1px solid var(--admin-color-border);
  border-bottom: none;
  border-radius: 4px 4px 0 0;
  background: var(--admin-color-table-heading-surface);
  color: var(--admin-color-text-label);
  cursor: pointer;
  transition: all 0.15s;
}
.tab-btn:hover {
  background: var(--admin-color-divider);
}
.tab-btn:focus-visible {
  outline: 2px solid var(--admin-color-primary);
  outline-offset: 2px;
}
.tab-btn[aria-pressed="true"] {
  background: var(--admin-color-primary);
  color: var(--admin-color-surface);
  border-color: var(--admin-color-primary);
  font-weight: 600;
}

/* ── 정보수정 폼 ── */
.edit-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.form-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.form-label {
  font-size: 12px;
  font-weight: 600;
  color: #4b5563;
}

/* ── 모달 내부 ── */
.modal-row {
  font-size: 12px;
  color: #4b5563;
  margin-bottom: 6px;
}
.modal-row.muted {
  color: #9ca3af;
}

/* ── 공통 색상 ── */
.red {
  color: #ef4444;
}
.orange {
  color: #f97316;
}
.blue {
  color: #2563eb;
}
.muted {
  color: #9ca3af;
}
.member-wrap {
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: auto;
}

</style>
