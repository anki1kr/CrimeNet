import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { AppError } from '@/lib/api/error';

export interface Case {
  id: string;
  title: string;
  description: string | null;
  status: string;
  severity: string;
  policeStationId: string;
  createdAt: string;
  updatedAt: string;
}

export function useCases(params?: any) {
  return useQuery({
    queryKey: ['cases', params],
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/api/cases', { params: { query: params } });
      if (error) throw new AppError(error.message || 'Failed to fetch cases', 500);
      return data?.data;
    }
  });
}

export function useCase(id: string) {
  return useQuery({
    queryKey: ['cases', id],
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/api/cases/{caseId}', { params: { path: { caseId: id } } });
      if (error) throw new AppError(error.message || 'Failed to fetch case', 500);
      return data?.data;
    }
  });
}

export function useCreateCase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: any) => {
      const { data, error } = await apiClient.POST('/api/cases', { body });
      if (error) throw new AppError(error.message || 'Failed to create case', 500);
      return data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cases'] });
    }
  });
}

export function useUpdateCase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string } & any) => {
      const { data, error } = await apiClient.PATCH('/api/cases/{caseId}', { params: { path: { caseId: id } }, body });
      if (error) throw new AppError(error.message || 'Failed to update case', 500);
      return data?.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      queryClient.invalidateQueries({ queryKey: ['cases', variables.id] });
    }
  });
}
