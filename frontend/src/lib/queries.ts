import { queryOptions } from "@tanstack/react-query";
import { api } from "./api";
import { overview, transaction } from "./contracts";
export const accountOverviewQuery = (account?: 1 | 2 | 12345) =>
  queryOptions({
    queryKey: account === undefined ? ["overview"] : ["overview", account],
    queryFn: ({ signal }) =>
      api(
        account === undefined ? "overview" : `overview?account=${account}`,
        overview,
        { signal },
      ),
  });
export const overviewQuery = accountOverviewQuery();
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
