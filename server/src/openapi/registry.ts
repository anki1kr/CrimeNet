import './setup.js';
import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { 
  caseSchema, 
  createCaseBodySchema, 
  updateCaseBodySchema 
} from '../validations/case.validation.js';
import { 
  uploadEvidenceBodySchema 
} from '../validations/evidence.validation.js';
import { 
  createInvitedUserBodySchema 
} from '../validations/invited-user.validation.js';
import { 
  policeStationSchema, 
  createPoliceStationBodySchema, 
  updatePoliceStationBodySchema 
} from '../validations/police-station.validation.js';

export const registry = new OpenAPIRegistry();

// Register Schemas
registry.register('Case', caseSchema);
registry.register('CreateCaseBody', createCaseBodySchema);
registry.register('UpdateCaseBody', updateCaseBodySchema);

registry.register('UploadEvidenceBody', uploadEvidenceBodySchema);

registry.register('CreateInvitedUserBody', createInvitedUserBodySchema);

registry.register('PoliceStation', policeStationSchema);
registry.register('CreatePoliceStationBody', createPoliceStationBodySchema);
registry.register('UpdatePoliceStationBody', updatePoliceStationBodySchema);

// Define API Paths (we can just define a few core ones to seed the openapi.json, like Case Export as explicitly asked)
registry.registerPath({
  method: 'post',
  path: '/api/cases/{caseId}/export',
  description: 'Export a case to a JSON package',
  request: {
    params: z.object({
      caseId: z.string().cuid(),
    }),
  },
  responses: {
    201: {
      description: 'Case export initialized.',
      content: {
        'application/json': {
          schema: z.object({
            message: z.string(),
            data: z.object({
              id: z.string(),
              caseId: z.string(),
              exportedById: z.string(),
              createdAt: z.string()
            }).passthrough()
          })
        }
      }
    }
  }
});
