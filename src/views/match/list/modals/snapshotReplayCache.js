const databaseName = 'scorenow-admin-snapshot-replay'
const storeName = 'snapshots'

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    let blocked = false
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(storeName, { keyPath: ['eventId', 'snapshotId'] })
      store.createIndex('event', 'eventId')
      store.createIndex('capture', ['eventId', 'snapshotId', 'capturedAt'])
    }
    request.onblocked = () => {
      blocked = true
      reject(new Error('브라우저 캐시를 열 수 없습니다.'))
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      if (blocked) return database.close()
      database.onversionchange = () => database.close()
      resolve(database)
    }
  })
}

async function transaction(mode, work) {
  const database = await openDatabase()
  try {
    const transaction = database.transaction(storeName, mode)
    const completion = new Promise((resolve, reject) => {
      transaction.oncomplete = resolve
      transaction.onabort = () => reject(transaction.error || new Error('브라우저 캐시 작업이 중단됐습니다.'))
    })
    const result = new Promise((resolve) => resolve(work(transaction.objectStore(storeName))))
    const [value] = await Promise.all([result, completion])
    return value
  } finally {
    database.close()
  }
}

function resultOf(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function cursorKeys(request) {
  return new Promise((resolve, reject) => {
    const keys = []
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return resolve(keys)
      keys.push(cursor.key)
      cursor.continue()
    }
  })
}

export function listReplaySources() {
  return transaction('readonly', (store) => cursorKeys(store.index('event').openKeyCursor(null, 'nextunique')))
}

export async function listReplaySnapshots(eventId) {
  const keys = await transaction('readonly', (store) => {
    const range = IDBKeyRange.bound([eventId], [eventId, []])
    return cursorKeys(store.index('capture').openKeyCursor(range))
  })
  return keys.map(([eventId, snapshotId, capturedAt]) => ({ eventId, snapshotId, capturedAt }))
}

export function readReplaySnapshot(eventId, snapshotId) {
  return transaction('readonly', (store) => resultOf(store.get([eventId, snapshotId])))
}

export function saveReplaySnapshot(snapshot) {
  return transaction('readwrite', (store) => new Promise((resolve, reject) => {
    const request = store.get([snapshot.eventId, snapshot.snapshotId])
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const previous = request.result
      if (previous) {
        const identical = previous.capturedAt === snapshot.capturedAt && previous.rawResponse === snapshot.rawResponse
        resolve(identical ? 'existing' : 'conflict')
        return
      }
      try {
        resultOf(store.add(snapshot)).then(() => resolve('saved'), reject)
      } catch (error) {
        reject(error)
      }
    }
  }))
}
