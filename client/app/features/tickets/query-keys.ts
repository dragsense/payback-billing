export const ticketKeys = {
  all: ["tickets"] as const,
  lists: () => [...ticketKeys.all, "list"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...ticketKeys.lists(), params] as const,
  detail: (id: string) => [...ticketKeys.all, "detail", id] as const,
  replies: (ticketId: string) => [...ticketKeys.all, "replies", ticketId] as const,
};
