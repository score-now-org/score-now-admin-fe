export function isMatchResultUnconfirmed(detail) {
  return detail?.statusCode === 'ENDED' && detail.result === 'UNKNOWN'
}
