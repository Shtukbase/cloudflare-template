// Every generator of the package by its action name, for the fresh check that re-runs them.
import type { Generator } from './core.ts';
import { typesFromSchema } from '../actions/types-from-schema.ts';
import { collectionFromSchema } from '../actions/collection-from-schema.ts';
import { connectorFromOpenapi } from '../actions/connector-from-openapi.ts';
import { connectorFromMcp } from '../actions/connector-from-mcp.ts';

export const GENERATORS: Record<string, Generator> = {
  [typesFromSchema.name]: typesFromSchema,
  [collectionFromSchema.name]: collectionFromSchema,
  [connectorFromOpenapi.name]: connectorFromOpenapi,
  [connectorFromMcp.name]: connectorFromMcp,
};
