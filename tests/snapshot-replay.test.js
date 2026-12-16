import assert from 'node:assert/strict'
import test from 'node:test'
import { isSnapshotReplayTarget } from '../src/views/match/list/snapshotReplayEligibility.js'
import { formatCaptureTime, parseReplaySnapshot } from '../src/views/match/list/modals/snapshotReplayInput.js'
import { useSnapshotReplay } from '../src/views/match/list/modals/useSnapshotReplay.js'
import client from '../src/api/client.js'
import { getAdminMatchDetail } from '../src/api/match.js'
import { getBaseballMatchDetail } from '../src/api/baseballMatch.js'

test('재현 진입은 저장된 경기 원천, 관리 방식, 종목을 사용한다', () => {
  const savedMatch = { sportCode: 'FOOTBALL', dataOrigin: 'MANUAL', dataSource: { type: 'manual' } }
  assert.equal(isSnapshotReplayTarget(savedMatch), true)
  assert.equal(isSnapshotReplayTarget({ ...savedMatch, sportCode: 'BASEBALL' }), true)
  assert.equal(isSnapshotReplayTarget({ ...savedMatch, sportCode: 'BASKETBALL' }), false)
  assert.equal(isSnapshotReplayTarget({ ...savedMatch, dataOrigin: 'BETS' }), false)
  assert.equal(isSnapshotReplayTarget({ ...savedMatch, status: 'ENDED', editStatus: 'IN_PLAY', editDataSourceType: 'external' }), true)
  assert.equal(isSnapshotReplayTarget({ ...savedMatch, dataSource: { type: 'external' }, editDataSourceType: 'manual' }), false)
})

const rawResponse = '{\n "results": [{"id": 9223372036854775807, "value": 1.0}, {"id": "00024"}]\n}'
const snapshot = { eventId: '00024', snapshotId: '20261216T021530Z', capturedAt: '2026-12-16T11:15:30+09:00', rawResponse }

test('여러 경기가 든 Observer 배치를 파싱하고 원문과 문자열 식별자를 보존한다', () => {
  const candidate = parseReplaySnapshot(JSON.stringify({ ...snapshot, matchId: 123 }))
  assert.deepEqual(candidate, snapshot)
  // 캐시 레코드와 HTTP 요청은 모두 이 네 필드를 사용한다.
  assert.deepEqual(structuredClone(candidate), snapshot)
  assert.deepEqual(JSON.parse(JSON.stringify(candidate)), snapshot)
  assert.equal(formatCaptureTime(snapshot.capturedAt), formatCaptureTime('2026-12-16T02:15:30Z'))
})

test('잘못된 Observer JSON, 식별자, 수집 시각과 개별 경기 입력을 거절한다', () => {
  assert.throws(() => parseReplaySnapshot('{'), /JSON/)
  for (const value of ['[]', 'null', '42']) assert.throws(() => parseReplaySnapshot(value), /객체/)
  for (const field of Object.keys(snapshot)) {
    const invalid = { ...snapshot }
    delete invalid[field]
    assert.throws(() => parseReplaySnapshot(JSON.stringify(invalid)), new RegExp(field))
  }
  for (const field of ['eventId', 'snapshotId']) {
    assert.throws(() => parseReplaySnapshot(JSON.stringify({ ...snapshot, [field]: 24 })), new RegExp(field))
  }
  for (const capturedAt of ['2026-12-16T11:15:30', '2026-02-30T11:15:30Z', '2026-12-16']) {
    assert.throws(() => parseReplaySnapshot(JSON.stringify({ ...snapshot, capturedAt })), /capturedAt/)
  }
  assert.throws(() => parseReplaySnapshot(JSON.stringify({ ...snapshot, rawResponse: '{"id":"00024"}' })), /results/)
  assert.throws(() => parseReplaySnapshot(JSON.stringify({ ...snapshot, rawResponse: 'bad' })), /배치 JSON/)
})

test('진행 중 상세를 확인한 뒤 고정 대상과 네 필드로 명시적 POST를 한 번 보낸다', async (t) => {
  const adapter = client.defaults.adapter
  t.after(() => { client.defaults.adapter = adapter })
  const requests = []
  let release
  let statusCode = 'NOT_STARTED'
  const applyResponse = { matchId: 42, eventId: snapshot.eventId, snapshotId: snapshot.snapshotId, outcome: 'applied' }
  client.defaults.adapter = async (config) => {
    requests.push(config)
    if (config.method === 'post') await new Promise((resolve) => { release = resolve })
    return { config, status: 200, statusText: 'OK', headers: {}, data: { data: config.method === 'post' ? applyResponse : { statusCode } } }
  }

  const replay = useSnapshotReplay('42', getAdminMatchDetail)
  const candidate = parseReplaySnapshot(JSON.stringify(snapshot))
  const restored = structuredClone(candidate)
  assert.equal(requests.length, 0)
  await replay.apply(candidate)
  await replay.loadDetail()
  await replay.apply(restored)
  assert.deepEqual(requests.map(({ method }) => method), ['get'])
  statusCode = 'IN_PLAY'
  await replay.loadDetail()

  const applying = replay.apply({ ...restored, matchId: 99 })
  await replay.apply(restored)
  await replay.apply(restored, true)
  assert.equal(replay.applying.value, true)
  release()
  await applying

  const writes = requests.filter(({ method }) => method === 'post')
  assert.equal(writes.length, 1)
  assert.equal(writes[0].url, '/api/v1/admin/matches/42/detail/event-view-snapshots')
  assert.deepEqual(JSON.parse(writes[0].data), snapshot)
  assert.equal(replay.result.value.outcome, applyResponse.outcome)
  assert.equal(requests.at(-1).method, 'get')
})

test('적용 후 야구 상세만 다시 조회하고 성공 시 대상 행 변경과 전후 값을 전달한다', async (t) => {
  const adapter = client.defaults.adapter
  t.after(() => { client.defaults.adapter = adapter })
  const requests = []
  const published = []
  let detailReads = 0
  client.defaults.adapter = async (config) => {
    requests.push([config.method, config.url])
    let data = { outcome: 'applied', matchId: 43, eventId: snapshot.eventId, snapshotId: snapshot.snapshotId }
    if (config.method === 'get') {
      detailReads++
      if (detailReads === 2) throw new Error('조회 실패')
      data = detailReads === 1
        ? { statusCode: 'IN_PLAY', statusName: '진행중', homeScore: 1, awayScore: 2 }
        : { statusCode: 'ENDED', statusName: '종료', homeScore: 5, awayScore: 2 }
    }
    return { config, status: 200, statusText: 'OK', headers: {}, data: { data } }
  }

  const replay = useSnapshotReplay('43', getBaseballMatchDetail, (update) => published.push(update))
  await replay.loadDetail()
  await replay.apply(snapshot)
  assert.equal(replay.result.value.outcome, 'applied')
  assert.match(replay.detailError.value, /적용됐지만/)
  assert.equal(replay.detail.value, null)
  assert.equal(replay.canApply(snapshot), false)
  assert.deepEqual(published, [])
  await replay.loadDetail()

  const patch = { status: 'ENDED', statusName: '종료', homeScore: 5, awayScore: 2 }
  assert.deepEqual(replay.result.value.before, { status: 'IN_PLAY', statusName: '진행중', homeScore: 1, awayScore: 2 })
  assert.deepEqual(replay.result.value.after, patch)
  assert.deepEqual(published, [{ matchId: '43', patch }])
  assert.deepEqual(requests, [
    ['get', '/api/v1/admin/matches/43/detail/baseball'],
    ['post', '/api/v1/admin/matches/43/detail/event-view-snapshots'],
    ['get', '/api/v1/admin/matches/43/detail/baseball'],
    ['get', '/api/v1/admin/matches/43/detail/baseball'],
  ])
})

test('닫힌 재현 흐름의 늦은 상세 응답은 목록에 전달하지 않는다', async (t) => {
  const adapter = client.defaults.adapter
  t.after(() => { client.defaults.adapter = adapter })
  let release
  let reads = 0
  client.defaults.adapter = async (config) => {
    if (config.method === 'get' && ++reads === 2) await new Promise((resolve) => { release = resolve })
    return { config, status: 200, statusText: 'OK', headers: {}, data: { data: config.method === 'get'
      ? { statusCode: 'IN_PLAY' } : { outcome: 'applied', matchId: 42, eventId: snapshot.eventId, snapshotId: snapshot.snapshotId } } }
  }

  const previous = useSnapshotReplay('42', getAdminMatchDetail, () => assert.fail('닫힌 대상이 갱신됐습니다.'))
  await previous.loadDetail()
  const pending = previous.apply(snapshot)
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(typeof release, 'function')
  previous.dispose()
  const current = useSnapshotReplay('47', getAdminMatchDetail)
  await current.loadDetail()
  release()
  await pending
  assert.equal(previous.detail.value, null)
  assert.equal(current.detail.value.statusCode, 'IN_PLAY')
})

test('서버의 건너뜀·거절·경로 비활성과 결과 확인 불가를 구분한다', async (t) => {
  const originalAdapter = client.defaults.adapter
  t.after(() => { client.defaults.adapter = originalAdapter })
  const reference = { matchId: 42, eventId: snapshot.eventId, snapshotId: snapshot.snapshotId }
  const scenarios = [
    { name: '건너뜀', response: { ...reference, outcome: 'skipped', reason: '대상 경기 종료' }, expected: 'skipped', reason: /대상 경기 종료/, reads: 2 },
    { name: '입력 거절', httpStatus: 400, error: { code: 'C001', message: '홈팀 불일치' }, expected: 'rejected', reason: /홈팀 불일치/, retry: true },
    { name: '대상 상세 없음', httpStatus: 404, error: { code: 'MD001', message: '경기 중계 정보 없음' }, expected: 'rejected', reason: /경기 중계 정보 없음/, retry: true },
    { name: '경로 없음', httpStatus: 404, error: { code: 'C002' }, expected: 'unavailable', reason: /적용 경로/ },
    { name: '서버 오류', httpStatus: 503, expected: 'uncertain', reason: /확인하지 못했습니다/ },
    { name: '응답 유실', expected: 'uncertain', reason: /확인하지 못했습니다/ },
    { name: '다른 스냅샷 응답', response: { ...reference, snapshotId: 'other', outcome: 'applied' }, expected: 'uncertain', reason: /확인하지 못했습니다/ },
  ]

  for (const scenario of scenarios) {
    await t.test(scenario.name, async () => {
      let reads = 0
      let writes = 0
      client.defaults.adapter = async (config) => {
        let data
        if (config.method === 'get') {
          reads++
          data = { statusCode: scenario.expected === 'skipped' && reads > 1 ? 'ENDED' : 'IN_PLAY' }
        } else {
          writes++
          assert.deepEqual(JSON.parse(config.data), snapshot)
          if (scenario.httpStatus) {
            throw Object.assign(new Error('서버 오류'), { response: { status: scenario.httpStatus, data: { error: scenario.error } } })
          }
          if (!scenario.response) throw new Error('응답 유실')
          data = scenario.response
        }
        return { config, status: 200, statusText: 'OK', headers: {}, data: { data } }
      }

      const replay = useSnapshotReplay('42', getAdminMatchDetail, () => assert.fail('적용이 확인되지 않았습니다.'))
      await replay.loadDetail()
      await replay.apply(snapshot)
      assert.equal(replay.result.value.outcome, scenario.expected)
      assert.match(replay.result.value.reason, scenario.reason)
      assert.equal(replay.canApply(snapshot), Boolean(scenario.retry))
      assert.equal(writes, 1)
      assert.equal(reads, scenario.reads ?? 1)
      if (scenario.expected === 'uncertain') {
        await replay.apply(snapshot)
        assert.equal(writes, 1)
        await replay.loadDetail()
        assert.equal(writes, 1)
        assert.equal(reads, 2)
        assert.equal(replay.canApply(snapshot), true)
      }
    })
  }
})
