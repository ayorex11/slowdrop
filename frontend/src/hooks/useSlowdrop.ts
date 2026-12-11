import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getWallet, listCampaigns, type Role } from "@/services/slowdrop";

export const walletKey = ["wallet"] as const;
export const campaignsKey = (address: string | undefined, role: Role) => ["campaigns", address ?? "none", role] as const;

export function useWallet() {
  return useQuery({ queryKey: walletKey, queryFn: getWallet, staleTime: Infinity });
}

export function useCampaigns(address: string | undefined, role: Role) {
  return useQuery({
    queryKey: campaignsKey(address, role),
    queryFn: () => listCampaigns(address as string, role),
    enabled: Boolean(address),
  });
}

/** Ticks every `ms` so live counters re-render. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

const K_PROFILE = "slowdrop:profile:";
export function readDisplayName(key: string): string {
  return localStorage.getItem(K_PROFILE + key) ?? "";
}
export function saveDisplayName(key: string, name: string) {
  localStorage.setItem(K_PROFILE + key, name.trim());
}
