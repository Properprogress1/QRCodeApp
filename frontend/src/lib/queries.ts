import { queryOptions } from "@tanstack/react-query";
import { api } from "./api";
import { overview, transaction } from "./contracts";
export const overviewQuery = queryOptions({
  queryKey: ["overview"],
  queryFn: ({ signal }) => api("overview", overview, { signal }),
});
export const transactionQuery = (id: string) =>
  queryOptions({
    queryKey: ["transaction", id],
    queryFn: ({ signal }) => api(`transaction/${id}`, transaction, { signal }),
    refetchInterval: (query) =>
      query.state.data?.status === "PENDING" &&
      query.state.dataUpdateCount < 12 &&
      query.state.fetchFailureCount === 0
        ? 5000
        : false,
  });
