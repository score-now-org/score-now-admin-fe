<template>
  <p class="result-notice" role="status">
    경기는 종료되었지만 결과를 확정할 수 없습니다. 경기 기록을 확인해 주세요.
  </p>
</template>

<style scoped>
.result-notice {
  margin: 0 0 6px;
  padding: 4px 8px;
  border-radius: var(--admin-control-radius);
  background: #fff5d9;
  color: var(--admin-color-text-label);
  font-size: var(--admin-font-size-label);
  line-height: 1.4;
  word-break: keep-all;
  overflow-wrap: anywhere;
}
</style>
