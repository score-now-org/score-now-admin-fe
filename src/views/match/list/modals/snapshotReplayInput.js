const captureTimeFormat = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/i
const captureTimeDisplay = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  dateStyle: 'medium',
  timeStyle: 'medium',
})

export function parseReplaySnapshot(input) {
  let value
  try {
    value = JSON.parse(input)
  } catch {
    throw new Error('Observer에서 복사한 JSON 형식을 확인해 주세요.')
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Observer JSON 객체 한 건을 입력해 주세요.')
  }

  const { eventId, snapshotId, capturedAt, rawResponse } = value
  for (const [name, field] of Object.entries({ eventId, snapshotId, capturedAt, rawResponse })) {
    if (typeof field !== 'string' || !field.trim()) {
      throw new Error(`${name}에 비어 있지 않은 문자열이 필요합니다.`)
    }
  }

  const [, captureDate] = capturedAt.match(captureTimeFormat) ?? []
  const calendarDate = new Date(`${captureDate}T00:00:00Z`)
  if (!Number.isFinite(Date.parse(capturedAt)) || !Number.isFinite(+calendarDate)
      || calendarDate.toISOString().slice(0, 10) !== captureDate) {
    throw new Error('capturedAt에는 시간대가 포함된 ISO 8601 시각이 필요합니다.')
  }

  let batch
  try {
    batch = JSON.parse(rawResponse)
  } catch {
    throw new Error('rawResponse의 배치 JSON 형식을 확인해 주세요.')
  }
  if (!Array.isArray(batch?.results)) {
    throw new Error('rawResponse에 results 배열이 있는 전체 배치를 입력해 주세요.')
  }

  return { eventId, snapshotId, capturedAt, rawResponse }
}

export function formatCaptureTime(capturedAt) {
  return `${captureTimeDisplay.format(new Date(capturedAt))} KST`
}
