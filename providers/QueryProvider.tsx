//tanstack query client and provider

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import React from "react";

// query client configuration
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 60 * 1, // 1 minute
      gcTime: 1000 * 60 * 60 * 24 * 3, // 3 days
      refetchOnReconnect: true,
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: 3,
      gcTime: 1000 * 60 * 60 * 24 * 3,
    },
  },
});

const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
});

// Only server cache is removed; installation preferences and unrelated keys survive.
export async function clearAccountQueryCache() {
  await queryClient.cancelQueries();
  queryClient.clear();
  await asyncStoragePersister.removeClient();
}

const shouldDehydrateQuery = (query: any) => {
  if (query.state.status !== "success") return false;
  if (query.meta?.persist === false) return false;
  return query.gcTime !== 0;
};

//Provider for tanstack
export function QueryProvider({ children }: { children: React.ReactNode }) {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: asyncStoragePersister,
        maxAge: 1000 * 60 * 60 * 24 * 3, // 3 days
        dehydrateOptions: {
          // Feature writes opting out must never become persisted/replayed actions.
          shouldDehydrateMutation: (mutation) => mutation.meta?.persist !== false && mutation.options.gcTime !== 0,
          shouldDehydrateQuery,
        },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
