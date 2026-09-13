import { createResourceHooks } from '@/lib/api/hooks/create-resource-hooks';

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

export const {
  useList: useCases,
  useGet: useCase,
  useCreate: useCreateCase,
  useUpdate: useUpdateCase,
} = createResourceHooks<Case>({
  baseQueryKey: 'cases',
  basePath: '/api/cases',
});
