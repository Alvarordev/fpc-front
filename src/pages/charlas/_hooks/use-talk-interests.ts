import { keepPreviousData, useQuery } from "@tanstack/react-query"
import {
  talkInterestsApi,
  type TalkInterestFilters,
} from "@/api/talk-interests"

export function useTalkInterests(filters: TalkInterestFilters = {}) {
  return useQuery({
    queryKey: ["talk-interests", filters],
    queryFn: () => talkInterestsApi.list(filters),
    staleTime: 30_000,
  })
}

export function useAllTalkInterests(filters: Omit<TalkInterestFilters, "limit" | "offset"> = {}) {
  return useQuery({
    queryKey: ["talk-interests", "all", filters],
    queryFn: () => talkInterestsApi.listAll(filters),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  })
}
