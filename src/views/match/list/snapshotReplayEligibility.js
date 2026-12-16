export function isSnapshotReplayTarget(match) {
  const sportCode = String(match?.sportCode ?? '').trim().toUpperCase()
  return match?.dataOrigin === 'MANUAL'
    && match.dataSource?.type === 'manual'
    && ['FOOTBALL', 'BASEBALL'].includes(sportCode)
}
