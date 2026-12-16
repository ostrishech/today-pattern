/*
 * 오늘의 패턴 · 브라우저 저장소 (IndexedDB)
 * - 기록과 PNG 파일을 이 브라우저 안에만 저장합니다. 외부 서버로 보내지 않습니다.
 * - 저장은 항상 새 기록을 추가합니다. 같은 날짜라도 기존 기록을 덮어쓰지 않습니다.
 */
(function (global) {
  'use strict';

  const DB_NAME = 'today-pattern';
  const DB_VERSION = 1;
  const STORE = 'entries';
  let dbPromise = null;

  function supported() {
    return typeof indexedDB !== 'undefined';
  }

  function openDb() {
    if (!supported()) {
      return Promise.reject(new Error('이 브라우저는 기록 저장을 지원하지 않아요.'));
    }
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE)) {
            const store = db.createObjectStore(STORE, { keyPath: 'id' });
            store.createIndex('date', 'date', { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          dbPromise = null;
          reject(req.error || new Error('저장소를 열 수 없어요.'));
        };
      });
    }
    return dbPromise;
  }

  // 트랜잭션 한 번으로 요청을 실행하고 결과를 돌려줍니다.
  function run(mode, work) {
    return openDb().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      let result;
      if (req) {
        req.onsuccess = () => { result = req.result; };
      }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error('저장 중 오류가 났어요.'));
      tx.onabort = () => reject(tx.error || new Error('저장이 취소되었어요.'));
    }));
  }

  function newId() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function add(entry) {
    const record = { ...entry, id: entry.id || newId() };
    return run('readwrite', (store) => store.add(record)).then(() => record);
  }

  function getAll() {
    return run('readonly', (store) => store.getAll()).then((list) => list || []);
  }

  // 브라우저가 저장 공간을 임의로 지우지 않도록 요청합니다. 거절돼도 기능은 그대로입니다.
  function requestPersistence() {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      navigator.storage.persist().catch(() => {});
    }
  }

  global.DiaryStore = { supported, add, getAll, requestPersistence };
})(window);
