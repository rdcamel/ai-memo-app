'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { v4 as uuidv4 } from 'uuid'
import { Memo, MemoFormData } from '@/types/memo'
import { memosRepository } from '@/utils/supabase/memos'
import { localStorageUtils } from '@/utils/localStorage'

const LS_MIGRATED_KEY = 'memo-app-ls-migrated'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isValidUuid(id: string): boolean {
  return UUID_REGEX.test(id)
}

async function migrateFromLocalStorage(): Promise<void> {
  if (typeof window === 'undefined') return
  if (localStorage.getItem(LS_MIGRATED_KEY)) return

  const lsMemos = localStorageUtils.getMemos()
  if (lsMemos.length === 0) {
    localStorage.setItem(LS_MIGRATED_KEY, '1')
    return
  }

  // DB에 이미 데이터가 있으면 마이그레이션 불필요 (시드 데이터 또는 기존 데이터 존재)
  const dbMemos = await memosRepository.getMemos()
  if (dbMemos.length > 0) {
    localStorage.setItem(LS_MIGRATED_KEY, '1')
    return
  }

  // UUID가 아닌 ID는 새 UUID로 교체 후 개별 삽입 (실패해도 나머지 계속 진행)
  const results = await Promise.allSettled(
    lsMemos.map(memo => {
      const normalized = isValidUuid(memo.id) ? memo : { ...memo, id: uuidv4() }
      return memosRepository.addMemo(normalized)
    })
  )

  const failed = results.filter(r => r.status === 'rejected').length
  if (failed > 0) {
    console.error(`localStorage migration: ${failed} memos failed to import`)
  }

  localStorage.setItem(LS_MIGRATED_KEY, '1')
}

export const useMemos = () => {
  const [memos, setMemos] = useState<Memo[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')

  // 메모 로드 (최초 1회 localStorage → DB 마이그레이션 후 로드)
  useEffect(() => {
    setLoading(true)
    migrateFromLocalStorage()
      .then(() => memosRepository.getMemos())
      .then(loadedMemos => {
        setMemos(loadedMemos)
      })
      .catch(error => {
        console.error('Failed to load memos:', error)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  // 메모 생성
  const createMemo = useCallback(async (formData: MemoFormData): Promise<Memo> => {
    const newMemo: Memo = {
      id: uuidv4(),
      ...formData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    // 낙관적 업데이트
    setMemos(prev => [newMemo, ...prev])

    try {
      await memosRepository.addMemo(newMemo)
    } catch (error) {
      // 실패 시 롤백
      setMemos(prev => prev.filter(m => m.id !== newMemo.id))
      throw error
    }

    return newMemo
  }, [])

  // 메모 업데이트
  const updateMemo = useCallback(
    async (id: string, formData: MemoFormData): Promise<void> => {
      const existingMemo = memos.find(memo => memo.id === id)
      if (!existingMemo) return

      const updatedMemo: Memo = {
        ...existingMemo,
        ...formData,
        updatedAt: new Date().toISOString(),
      }

      // 낙관적 업데이트
      setMemos(prev => prev.map(memo => (memo.id === id ? updatedMemo : memo)))

      try {
        await memosRepository.updateMemo(updatedMemo)
      } catch (error) {
        // 실패 시 롤백
        setMemos(prev => prev.map(memo => (memo.id === id ? existingMemo : memo)))
        throw error
      }
    },
    [memos]
  )

  // 메모 삭제
  const deleteMemo = useCallback(async (id: string): Promise<void> => {
    const memoToDelete = memos.find(m => m.id === id)

    // 낙관적 업데이트
    setMemos(prev => prev.filter(memo => memo.id !== id))

    try {
      await memosRepository.deleteMemo(id)
    } catch (error) {
      // 실패 시 롤백
      if (memoToDelete) {
        setMemos(prev => [memoToDelete, ...prev])
      }
      throw error
    }
  }, [memos])

  // 요약 저장
  const saveSummary = useCallback(async (id: string, summary: string): Promise<void> => {
    setMemos(prev =>
      prev.map(memo => (memo.id === id ? { ...memo, summary } : memo))
    )

    try {
      await memosRepository.updateSummary(id, summary)
    } catch (error) {
      console.error('Failed to save summary:', error)
      throw error
    }
  }, [])

  // 메모 검색
  const searchMemos = useCallback((query: string): void => {
    setSearchQuery(query)
  }, [])

  // 카테고리 필터링
  const filterByCategory = useCallback((category: string): void => {
    setSelectedCategory(category)
  }, [])

  // 특정 메모 가져오기
  const getMemoById = useCallback(
    (id: string): Memo | undefined => {
      return memos.find(memo => memo.id === id)
    },
    [memos]
  )

  // 필터링된 메모 목록
  const filteredMemos = useMemo(() => {
    let filtered = memos

    if (selectedCategory !== 'all') {
      filtered = filtered.filter(memo => memo.category === selectedCategory)
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(
        memo =>
          memo.title.toLowerCase().includes(query) ||
          memo.content.toLowerCase().includes(query) ||
          memo.tags.some(tag => tag.toLowerCase().includes(query))
      )
    }

    return filtered
  }, [memos, selectedCategory, searchQuery])

  // 모든 메모 삭제
  const clearAllMemos = useCallback(async (): Promise<void> => {
    const backup = [...memos]
    setMemos([])
    setSearchQuery('')
    setSelectedCategory('all')

    try {
      await Promise.all(backup.map(m => memosRepository.deleteMemo(m.id)))
    } catch (error) {
      setMemos(backup)
      throw error
    }
  }, [memos])

  // 통계 정보
  const stats = useMemo(() => {
    const totalMemos = memos.length
    const categoryCounts = memos.reduce(
      (acc, memo) => {
        acc[memo.category] = (acc[memo.category] || 0) + 1
        return acc
      },
      {} as Record<string, number>
    )

    return {
      total: totalMemos,
      byCategory: categoryCounts,
      filtered: filteredMemos.length,
    }
  }, [memos, filteredMemos])

  return {
    // 상태
    memos: filteredMemos,
    allMemos: memos,
    loading,
    searchQuery,
    selectedCategory,
    stats,

    // 메모 CRUD
    createMemo,
    updateMemo,
    deleteMemo,
    getMemoById,

    // 요약
    saveSummary,

    // 필터링 & 검색
    searchMemos,
    filterByCategory,

    // 유틸리티
    clearAllMemos,
  }
}
