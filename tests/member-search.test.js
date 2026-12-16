import test from 'node:test'
import assert from 'node:assert/strict'
import client from '../src/api/client.js'
import { useUserMngr } from '../src/views/user/base/composables/useUserMngr.js'

function response(config, values = {}) {
  return { status: 200, statusText: 'OK', headers: {}, config,
    data: { data: { content: [], totalElements: 0, totalPages: 0, number: 0, size: 15, ...values } } }
}

test('search and tab filters are sent to the server before pagination', async () => {
  const page = useUserMngr()
  let sent
  client.defaults.adapter = async (config) => { sent = config; return response(config, { totalElements: 27, totalPages: 2 }) }
  page.pagination.value.currentPage = 1
  page.filter.value.nickname = 'fan'
  page.filter.value.socialId = 'social-id'
  await page.doSearch()
  assert.equal(sent.url, '/api/v1/admin/members')
  assert.equal(sent.params.nickname, 'fan')
  assert.equal(sent.params.socialId, 'social-id')
  assert.equal(sent.params.page, 0)
  assert.equal(page.pagination.value.totalElements, 27)
  page.pagination.value.currentPage = 1
  await page.onTabChange('탈퇴 회원')
  assert.equal(sent.params.status, 'deleted')
  assert.equal(sent.params.page, 0)
  assert.equal(sent.params.nickname, undefined)
  assert.equal(sent.params.socialId, undefined)
  await page.onTabChange('영구탈퇴회원')
  assert.equal(sent.params.status, 'permanently_withdrawn')
})

test('banned members keep their own filter across search, paging and reset', async () => {
  const page = useUserMngr()
  assert.deepEqual(page.tabs, ['회원', '경고회원', '정지회원', '영구탈퇴회원', '탈퇴 회원'])
  const expiry = '2026-12-23T14:00:00Z'
  const requests = []
  client.defaults.adapter = async config => {
    requests.push(config.params)
    return response(config, {
      number: config.params.page, size: config.params.size, totalElements: 17, totalPages: 2,
      content: [
        { memberId: 7, status: 'BANNED', banExpiresAt: expiry },
        { memberId: 8, status: 'BANNED', banExpiresAt: null },
      ],
    })
  }
  await page.onTabChange('경고회원')
  assert.equal(requests.pop().minWarningCnt, 1)
  page.filter.value.nickname = 'previous'
  page.pagination.value.currentPage = 1
  await page.onTabChange('정지회원')
  assert.equal(page.users.value[0].status, 'banned')
  assert.equal(page.users.value[0].banExpiresAt, expiry)
  assert.equal(page.users.value[1].banExpiresAt, null)
  assert.equal(page.pagination.value.totalElements, 17)

  page.filter.value.nickname = 'fan'
  await page.doSearch()
  await page.changePage(1)
  await page.resetFilter()
  await page.changePageSize(30)
  assert.deepEqual(requests, [
    { status: 'banned', page: 0, size: 15 },
    { status: 'banned', nickname: 'fan', page: 0, size: 15 },
    { status: 'banned', nickname: 'fan', page: 1, size: 15 },
    { status: 'banned', page: 0, size: 15 },
    { status: 'banned', page: 0, size: 30 },
  ])
  await page.onTabChange('회원')
  assert.deepEqual(requests.at(-1), { excludeWithdrawn: true, page: 0, size: 30 })
})

test('a slow old response cannot overwrite a newer search', async () => {
  const page = useUserMngr()
  const requests = []
  client.defaults.adapter = (config) => new Promise((resolve) => requests.push(() => resolve(response(config, {
    content: [{ memberId: config.params.memberId, status: 'ACTIVE' }], totalElements: 1, totalPages: 1,
  }))))
  page.filter.value.memberId = 1
  const old = page.doSearch()
  page.filter.value.memberId = 2
  const current = page.doSearch()
  requests[1]()
  await current
  requests[0]()
  await old
  assert.equal(page.users.value[0].memberId, 2)
  assert.equal(page.loading.value, false)
})

test('removing the last result on a page returns to the previous page', async () => {
  const page = useUserMngr()
  const requested = []
  client.defaults.adapter = async config => {
    requested.push(config.params.page)
    return response(config, { number: config.params.page, totalPages: 2, totalElements: 16 })
  }
  page.pagination.value.currentPage = 2
  await page.fetchUsers()
  assert.deepEqual(requested, [2, 1])
  assert.equal(page.pagination.value.currentPage, 1)
})
