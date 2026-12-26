import assert from 'node:assert/strict'
import test from 'node:test'
import { isMatchResultUnconfirmed } from '../src/views/match/list/panels/matchResult.js'

test('종료된 경기의 미확정 여부는 점수와 종료 방식에 관계없이 서버 판정을 따른다', () => {
  const detail = { statusCode: 'ENDED', homeScore: 3, awayScore: 0 }
  assert.equal(isMatchResultUnconfirmed({ ...detail, result: 'UNKNOWN' }), true)
  for (const result of ['HOME_WIN', 'AWAY_WIN', 'DRAW']) {
    assert.equal(isMatchResultUnconfirmed({ ...detail, result }), false)
  }
})

test('경기 종료 전이거나 구버전 상세 응답이면 안내하지 않는다', () => {
  for (const statusCode of ['NOT_STARTED', 'IN_PLAY', null, undefined]) {
    assert.equal(isMatchResultUnconfirmed({ statusCode, result: 'UNKNOWN' }), false)
  }
  assert.equal(isMatchResultUnconfirmed({ statusCode: 'ENDED' }), false)
  assert.equal(isMatchResultUnconfirmed({ statusCode: 'ENDED', result: null }), false)
})
