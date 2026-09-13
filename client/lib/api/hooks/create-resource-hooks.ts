import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface FetchOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

async function fetchApi<T>(path: string, options: FetchOptions = {}): Promise<T> {
  let url = `${process.env.NEXT_PUBLIC_API_BASE_URL || ''}${path}`;
  if (options.params) {
    const searchParams = new URLSearchParams();
    Object.entries(options.params).forEach(([key, val]) => {
      if (val !== undefined) searchParams.append(key, String(val));
    });
    const qs = searchParams.toString();
    if (qs) url += `?${qs}`;
  }

  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!res.ok) {
    let errMessage = 'API Request failed';
    try {
      const errData = await res.json();
      errMessage = errData.message || errMessage;
    } catch {
      // Ignore JSON parse errors on failure
    }
    throw new Error(errMessage);
  }

  return res.json() as Promise<T>;
}

export interface ResourceHooksOptions {
  baseQueryKey: string;
  basePath: string;
}

export function createResourceHooks<
  TModel,
  TCreate = Partial<TModel>,
  TUpdate = Partial<TModel>
>(options: ResourceHooksOptions) {
  const { baseQueryKey, basePath } = options;

  function useList(params?: Record<string, any>) {
    return useQuery({
      queryKey: [baseQueryKey, 'list', params],
      queryFn: () => fetchApi<{ data: { data: TModel[]; total: number } | TModel[] }>(basePath, { params }),
    });
  }

  function useGet(id: string) {
    return useQuery({
      queryKey: [baseQueryKey, 'detail', id],
      queryFn: () => fetchApi<{ data: TModel }>(`${basePath}/${id}`),
      enabled: !!id,
    });
  }

  function useCreate() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (data: TCreate) =>
        fetchApi<{ data: TModel }>(basePath, {
          method: 'POST',
          body: JSON.stringify(data),
        }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: [baseQueryKey, 'list'] });
      },
    });
  }

  function useUpdate() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, data }: { id: string; data: TUpdate }) =>
        fetchApi<{ data: TModel }>(`${basePath}/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(data),
        }),
      onSuccess: (_, { id }) => {
        queryClient.invalidateQueries({ queryKey: [baseQueryKey, 'list'] });
        queryClient.invalidateQueries({ queryKey: [baseQueryKey, 'detail', id] });
      },
    });
  }

  return {
    useList,
    useGet,
    useCreate,
    useUpdate,
  };
}
