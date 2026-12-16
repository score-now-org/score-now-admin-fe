<template>
  <div class="broadcast-content">
    <slot />
  </div>
</template>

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
</style>
