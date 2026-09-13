import createClient from 'openapi-fetch';
import type { paths } from './generated-types.js';

export const apiClient = createClient<paths>({ baseUrl: '/' });
